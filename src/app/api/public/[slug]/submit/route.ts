import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { json, notFound, badRequest, requestOrigin } from "@/lib/api"
import { audit } from "@/lib/audit"

/**
 * Member submits the payment form: enters user data and sees
 * the amount (FR-1.4 / FR-4.1 "pending" entry point). Creates
 * the member + a PENDING payment and returns the checkout link.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const form = await db.paymentForm.findUnique({ where: { slug } })
  if (!form || !form.published) return notFound("Payment form not found")

  const body = await req.json()
  const name = String(body.name ?? "").trim()
  const email = String(body.email ?? "").trim().toLowerCase()
  const phone = String(body.phone ?? "").trim()
  const cardId = String(body.cardId ?? "")

  if (!name) return badRequest("Your name is required")
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return badRequest("A valid email is required")
  if (phone.replace(/\D/g, "").length < 7) return badRequest("A valid phone number (with country code) is required")

  const card = await db.subscriptionCard.findFirst({ where: { id: cardId, ownerId: form.ownerId, active: true } })
  if (!card) return badRequest("Please choose a subscription card")

  // Dedupe by phone within this owner's members
  let member = await db.member.findFirst({ where: { ownerId: form.ownerId, phone } })
  if (member) {
    member = await db.member.update({
      where: { id: member.id },
      data: { name, email, cardId: card.id, status: member.status === "CANCELLED" ? "PENDING" : member.status },
    })
  } else {
    member = await db.member.create({
      data: { ownerId: form.ownerId, name, email, phone, cardId: card.id, status: "PENDING" },
    })
  }

  const payment = await db.payment.create({
    data: {
      ownerId: form.ownerId,
      memberId: member.id,
      cardId: card.id,
      amount: card.amount,
      currency: card.currency,
      status: "PENDING",
      ref: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    },
  })

  await audit({
    ownerId: form.ownerId,
    action: "payment.created",
    target: payment.ref,
    meta: { member: member.name, amount: card.amount, currency: card.currency },
  })

  const checkoutUrl = `${requestOrigin(req)}/f/${form.slug}/checkout/${payment.ref}`
  return json({ ok: true, checkoutUrl, payment: { ref: payment.ref, amount: payment.amount, currency: payment.currency } })
}
