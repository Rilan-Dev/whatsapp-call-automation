import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { json, notFound } from "@/lib/api"

/**
 * The member saw the amount but decided not to pay right now
 * (FR-4.1 "pending" definition). The payment stays PENDING and
 * the next automation tick sends the pending-payment reminder
 * with the payment link (or the owner's custom pending
 * message).
 */
export async function POST(_req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params
  const payment = await db.payment.findUnique({ where: { ref: paymentId } })
  if (!payment) return notFound("Payment not found")

  // Nothing to change - the payment is already PENDING. The
  // reminder is queued by the engine on the next tick (one
  // reminder per payment).
  return json({ ok: true, status: payment.status })
}
