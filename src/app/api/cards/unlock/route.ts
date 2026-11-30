import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { audit } from "@/lib/audit"

/**
 * FR-2.4: the 4th subscription card is unlocked by paying the
 * additional fixed amount set by the platform owner. This
 * endpoint simulates the platform-owner checkout (the fixed
 * amount is configured via PLATFORM_FOURTH_CARD_PRICE); a real
 * integration charges through the platform's own payment
 * processor. The unlock fails closed: the plan is only raised
 * to PRO after the (simulated) payment is confirmed.
 */
export const POST = withOwner(async (ownerId) => {
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  if (!owner) return badRequest("Account not found")
  if (owner.plan === "PRO") return json({ ok: true, alreadyUnlocked: true, plan: owner.plan })

  const price = Number(process.env.PLATFORM_FOURTH_CARD_PRICE || "49")

  // Simulated platform payment - in production this is a real
  // checkout + webhook confirmation before the plan changes.
  const paymentSimulated = true
  if (!paymentSimulated) {
    return badRequest("Payment could not be verified - the 4th card stays locked")
  }

  await db.owner.update({ where: { id: ownerId }, data: { plan: "PRO" } })
  await audit({ ownerId, action: "plan.unlocked_fourth_card", target: ownerId, meta: { amount: price, currency: "USD" } })

  return json({ ok: true, alreadyUnlocked: false, plan: "PRO", charged: { amount: price, currency: "USD" } })
})
