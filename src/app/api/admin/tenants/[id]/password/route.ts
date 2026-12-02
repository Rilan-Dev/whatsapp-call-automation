import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/crypto"
import { withAdmin, json, badRequest, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

/** Reset a tenant's password (platform admin support action). */
export const POST = withAdmin(async (admin, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const owner = await db.owner.findUnique({ where: { id } })
  if (!owner) return notFound("Tenant not found")

  const body = await req.json().catch(() => ({}))
  const password = String(body.password ?? "")
  if (password.length < 8) return badRequest("Password must be at least 8 characters")

  await db.owner.update({ where: { id }, data: { passwordHash: hashPassword(password) } })
  await audit({ ownerId: id, actor: `admin:${admin.id}`, action: "tenant.password_reset", target: id, meta: { email: owner.email } })

  return json({ ok: true })
})
