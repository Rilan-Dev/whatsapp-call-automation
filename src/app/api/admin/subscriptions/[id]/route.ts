import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json, badRequest, notFound } from "@/lib/api"
import { setSubscriptionStatus } from "@/lib/subscription"

/** Edit a subscription: change status (cancel / reactivate / mark expired). */
export const PATCH = withAdmin(async (_admin, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const sub = await db.tenantSubscription.findUnique({ where: { id } })
  if (!sub) return notFound("Subscription not found")

  const body = await req.json()
  const allowed = ["TRIAL", "ACTIVE", "EXPIRED", "CANCELLED"]
  const status = String(body.status ?? "")
  if (!allowed.includes(status)) return badRequest("Status must be one of " + allowed.join(", "))

  const updated = await setSubscriptionStatus(id, status as "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED", `admin:${_admin.id}`)
  return json({ ok: true, subscription: updated })
})
