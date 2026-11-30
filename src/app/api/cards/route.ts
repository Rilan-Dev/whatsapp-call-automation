import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { audit } from "@/lib/audit"

export const MAX_STANDARD_CARDS = 3
export const MAX_TOTAL_CARDS = 4

/**
 * FR-2: subscription cards. Up to 3 cards are standard; the
 * 4th requires the paid unlock (plan PRO). Card creation is
 * rejected beyond the limits (fail-closed, Clara plan-guard
 * pattern).
 */
export const GET = withOwner(async (ownerId) => {
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  const cards = await db.subscriptionCard.findMany({
    where: { ownerId },
    orderBy: { position: "asc" },
  })
  return json({
    cards,
    plan: owner?.plan ?? "STANDARD",
    fourthCardUnlocked: owner?.plan === "PRO",
  })
})

export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const title = String(body.title ?? "").trim()
  const description = body.description ? String(body.description).trim() : null
  const amount = Number(body.amount)
  const currency = String(body.currency ?? "USD").trim().toUpperCase()

  if (!title) return badRequest("Card title is required")
  if (!Number.isFinite(amount) || amount <= 0) return badRequest("Amount must be a positive number")
  if (!/^[A-Z]{3}$/.test(currency)) return badRequest("Currency must be a 3-letter code (e.g. USD)")

  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  const count = await db.subscriptionCard.count({ where: { ownerId } })

  if (count >= MAX_TOTAL_CARDS) {
    return badRequest(`Maximum ${MAX_TOTAL_CARDS} cards are supported`)
  }
  if (count >= MAX_STANDARD_CARDS && owner?.plan !== "PRO") {
    // Fail closed: the 4th card is only available after the unlock payment is verified
    return badRequest(
      `Up to ${MAX_STANDARD_CARDS} cards are included as standard. Unlock the 4th card for the additional fixed amount to add more.`
    )
  }

  const card = await db.subscriptionCard.create({
    data: { ownerId, title, description, amount, currency, position: count },
  })
  await audit({ ownerId, action: "card.created", target: card.id, meta: { title, amount, currency } })
  return json({ ok: true, card })
})
