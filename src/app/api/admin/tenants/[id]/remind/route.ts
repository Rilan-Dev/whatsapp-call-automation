import { db } from "@/lib/db"
import { withAdmin, json, notFound } from "@/lib/api"
import { sendSubscriptionReminderNow } from "@/lib/subscription"

/** Send a subscription expiry reminder to the tenant right now (WhatsApp + email). */
export const POST = withAdmin(async (admin, _req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const owner = await db.owner.findUnique({ where: { id } })
  if (!owner) return notFound("Tenant not found")

  const result = await sendSubscriptionReminderNow(id, `admin:${admin.id}`)
  if (!result) return notFound("Tenant has no subscription")

  return json({ ok: true, result })
})
