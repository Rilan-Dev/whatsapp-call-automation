import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { json, notFound, badRequest, requestOrigin } from "@/lib/api"
import { onPaymentSucceeded } from "@/lib/scheduler/engine"
import { audit } from "@/lib/audit"

/**
 * Simulated payment success. In production the payment
 * provider's webhook calls this (or an equivalent internal
 * handler) after confirming the charge; the rest of the flow
 * (member CONFIRMED + FR-4.2 confirmation message) is
 * identical.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params
  const payment = await db.payment.findUnique({ where: { ref: paymentId } })
  if (!payment) return notFound("Payment not found")
  if (payment.status === "SUCCEEDED") return badRequest("This payment is already completed")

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
  const origin = requestOrigin(req)
  await onPaymentSucceeded(
    { ...updated, member: { ...member, card: null } },
    origin
  )

  await audit({ ownerId: payment.ownerId, action: "payment.succeeded", target: payment.ref, meta: { amount: payment.amount } })

  return json({ ok: true, status: "SUCCEEDED" })
}
