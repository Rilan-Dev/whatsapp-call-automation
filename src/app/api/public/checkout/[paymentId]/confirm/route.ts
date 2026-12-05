import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { decryptSecret } from "@/lib/crypto"
import { json, notFound, badRequest, requestOrigin } from "@/lib/api"
import { retrieveStripeSession, stripeUnitAmount } from "@/lib/providers/payment"
import { onPaymentSucceeded } from "@/lib/scheduler/engine"
import { audit } from "@/lib/audit"

/**
 * Confirm a Stripe checkout: after the member pays on Stripe's
 * hosted page they are redirected back with ?session_id=...
 * The session is retrieved from Stripe server-side (never trust
 * the client) - only a session that is really paid, belongs to
 * this payment ref and matches the amount marks the payment
 * SUCCEEDED, the member CONFIRMED and queues the FR-4.2
 * confirmation message.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params
  const body = await req.json().catch(() => ({}))
  const sessionId = String(body.sessionId ?? "").trim()
  if (!sessionId) return badRequest("Missing Stripe session id")

  const payment = await db.payment.findUnique({
    where: { ref: paymentId },
    include: { member: true, owner: { include: { form: true } } },
  })
  if (!payment) return notFound("Payment not found")
  if (payment.status === "SUCCEEDED") return json({ ok: true, status: "SUCCEEDED", alreadyConfirmed: true })

  const form = payment.owner.form
  if (!form || form.provider !== "stripe") {
    return badRequest("This payment does not run on Stripe")
  }
  const apiKey = decryptSecret(form.apiKeyEnc)
  if (!apiKey) return badRequest("The stored payment key could not be decrypted - the business owner must re-save their Stripe key")

  const session = await retrieveStripeSession(apiKey, sessionId)
  if (!session.ok) return json({ ok: false, error: session.detail }, 502)

  // Anti-forgery checks: the session must reference this payment
  // and match its amount before we confirm anything.
  if (session.paymentRef !== payment.ref) {
    return badRequest("This Stripe session belongs to a different payment")
  }
  if (!session.paid) {
    return json({ ok: false, status: payment.status, error: `Stripe reports this session as not paid (${session.detail})` }, 402)
  }
  const expected = stripeUnitAmount(payment.amount, payment.currency)
  if (session.amountTotal !== undefined && session.amountTotal !== expected) {
    return badRequest(`Amount mismatch: Stripe charged ${session.amountTotal} but this payment expects ${expected}`)
  }

  const updated = await db.payment.update({
    where: { id: payment.id },
    data: { status: "SUCCEEDED", paidAt: new Date() },
  })
  const member = await db.member.update({
    where: { id: payment.memberId },
    data: { status: "CONFIRMED" },
  })

  await onPaymentSucceeded({ ...updated, member: { ...member, card: null } }, requestOrigin(req))

  await audit({
    ownerId: payment.ownerId,
    action: "payment.succeeded",
    target: payment.ref,
    meta: { amount: payment.amount, provider: "stripe", session: session.detail },
  })

  return json({ ok: true, status: "SUCCEEDED", provider: "stripe" })
}

export const dynamic = "force-dynamic"
