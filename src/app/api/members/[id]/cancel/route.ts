import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, notFound, badRequest, requestOrigin } from "@/lib/api"
import { onMemberCancelled } from "@/lib/scheduler/engine"
import { audit } from "@/lib/audit"

/**
 * FR-4.3 trigger: the owner marks a membership as cancelled.
 * (How cancellation is detected is BRD open item 7; V1 uses an
 * explicit owner action. The system then sends the automated
 * cancellation confirmation + appreciation messages.)
 */
export const POST = withOwner(async (ownerId, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const member = await db.member.findFirst({ where: { id, ownerId } })
  if (!member) return notFound("Member not found")
  if (member.status === "CANCELLED") return badRequest("This member is already cancelled")

  const updated = await db.member.update({
    where: { id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  })

  const origin = requestOrigin(req)
  await onMemberCancelled(updated, origin)
  await audit({ ownerId, action: "member.cancelled", target: id, meta: { name: member.name } })

  return json({ ok: true, member: updated })
})
