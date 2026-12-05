import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { json, notFound } from "@/lib/api"

/** Checkout status for a payment reference (public, unguessable ref). */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await ctx.params
  const payment = await db.payment.findUnique({
    where: { ref: paymentId },
    include: {
      card: { select: { title: true, description: true } },
      member: { select: { name: true } },
      owner: { select: { businessName: true, form: { select: { provider: true } } } },
    },
  })
  if (!payment) return notFound("Payment not found")

  return json({
    payment: {
      ref: payment.ref,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      cardTitle: payment.card?.title ?? null,
      memberName: payment.member.name,
      businessName: payment.owner.businessName,
      provider: payment.owner.form?.provider ?? "payment-simulation",
    },
  })
}
