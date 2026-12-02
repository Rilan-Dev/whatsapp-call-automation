import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

/** Suspend / un-suspend a tenant (suspension blocks login + all automation). */
export const POST = withAdmin(async (admin, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const owner = await db.owner.findUnique({ where: { id } })
  if (!owner) return notFound("Tenant not found")

  const body = await req.json().catch(() => ({}))
  const suspended = !!body.suspended

  await db.owner.update({ where: { id }, data: { suspended } })
  await audit({
    ownerId: id,
    actor: `admin:${admin.id}`,
    action: suspended ? "tenant.suspended" : "tenant.unsuspended",
    target: id,
    meta: { email: owner.email },
  })

  return json({ ok: true, suspended })
})
