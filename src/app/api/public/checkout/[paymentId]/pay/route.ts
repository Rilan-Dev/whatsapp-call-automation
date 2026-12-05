import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { decryptSecret } from "@/lib/crypto"
import { json, notFound, badRequest, requestOrigin } from "@/lib/api"
import { createStripeCheckoutSession } from "@/lib/providers/payment"
import { onPaymentSucceeded } from "@/lib/scheduler/engine"
import { audit } from "@/lib/audit"

/**
 * The member's "Pay now" action.
 *
 * Real provider (Stripe): creates a REAL Stripe Checkout Session
 * for this payment and returns redirectUrl - the member pays on
 * Stripe's hosted page and comes back with ?session_id=..., which
 * is verified server-side by /api/public/checkout/[id]/confirm.
 * Only that verification marks the payment SUCCEEDED.
 *
 * Simulation provider: marks the payment SUCCEEDED directly (no
 * real money moves). In production the provider's webhook would
 * call an equivalent internal handler after confirming the charge;
 * the rest of the flow (member CONFIRMED + FR-4.2 confirmation
 * message) is identical.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params
  const payment = await db.payment.findUnique({
    where: { ref: paymentId },
    include: { member: true, card: true, owner: { include: { form: true } } },
  })
  if (!payment) return notFound("Payment not found")
  if (payment.status === "SUCCEEDED") return badRequest("This payment is already completed")

  const form = payment.owner.form
  const origin = requestOrigin(req)

  // ------------------------------------------------ real Stripe checkout
  if (form && form.provider === "stripe") {
    const apiKey = decryptSecret(form.apiKeyEnc)
    if (!apiKey) return badRequest("The stored payment key could not be decrypted - the business owner must re-save their Stripe key")

    const session = await createStripeCheckoutSession({
      apiKey,
      paymentRef: payment.ref,
      amount: payment.amount,
      currency: payment.currency,
      cardTitle: payment.card?.title ?? "Subscription",
      businessName: payment.owner.businessName,
      memberEmail: payment.member.email,
      successUrl: `${origin}/f/${form.slug}/checkout/${payment.ref}?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/f/${form.slug}/checkout/${payment.ref}`,
    })
    if (!session.ok || !session.redirectUrl) {
      return json({ ok: false, error: session.detail }, 502)
    }
    await audit({
      ownerId: payment.ownerId,
      action: "payment.stripe_session_created",
      target: payment.ref,
      meta: { detail: session.detail },
    })
    return json({ ok: true, provider: "stripe", redirectUrl: session.redirectUrl, detail: session.detail })
  }

  // ------------------------------------------------ simulated checkout
  const updated = await db.payment.update({
    where: { id: payment.id },
    data: { status: "SUCCEEDED", paidAt: new Date() },
  })

  // Member becomes CONFIRMED
  const member = await db.member.update({
    where: { id: payment.memberId },
    data: { status: "CONFIRMED" },
  })

  // FR-4.2: automated confirmation message
  await onPaymentSucceeded(
    { ...updated, member: { ...member, card: null } },
    origin
  )

  await audit({ ownerId: payment.ownerId, action: "payment.succeeded", target: payment.ref, meta: { amount: payment.amount, simulated: true } })

  return json({ ok: true, status: "SUCCEEDED", provider: "payment-simulation" })
}

export const dynamic = "force-dynamic"
