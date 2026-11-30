import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

export const PATCH = withOwner(async (ownerId, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const body = await req.json()

  const card = await db.subscriptionCard.findFirst({ where: { id, ownerId } })
  if (!card) return notFound("Card not found")

  const data: Record<string, unknown> = {}
  if (body.title !== undefined) {
    const title = String(body.title).trim()
    if (!title) return badRequest("Card title cannot be empty")
    data.title = title
  }
  if (body.description !== undefined) data.description = body.description ? String(body.description).trim() : null
  if (body.amount !== undefined) {
    const amount = Number(body.amount)
    if (!Number.isFinite(amount) || amount <= 0) return badRequest("Amount must be a positive number")
    data.amount = amount
  }
  if (body.currency !== undefined) {
    const currency = String(body.currency).trim().toUpperCase()
    if (!/^[A-Z]{3}$/.test(currency)) return badRequest("Currency must be a 3-letter code (e.g. USD)")
    data.currency = currency
  }
  if (body.active !== undefined) data.active = Boolean(body.active)

  const updated = await db.subscriptionCard.update({ where: { id }, data })
  await audit({ ownerId, action: "card.updated", target: id, meta: data as Record<string, unknown> })
  return json({ ok: true, card: updated })
})

export const DELETE = withOwner(async (ownerId, _req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const card = await db.subscriptionCard.findFirst({ where: { id, ownerId } })
  if (!card) return notFound("Card not found")

  await db.subscriptionCard.delete({ where: { id } })
  await audit({ ownerId, action: "card.deleted", target: id, meta: { title: card.title } })
  return json({ ok: true })
})
