import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, notFound, badRequest } from "@/lib/api"
import { audit } from "@/lib/audit"

export const DELETE = withOwner(async (ownerId, _req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const recording = await db.recording.findFirst({ where: { id, ownerId } })
  if (!recording) return notFound("Recording not found")

  const inUse = await db.schedule.findFirst({ where: { recordingId: id } })
  if (inUse) return badRequest("This recording is used by an active schedule. Remove the schedule first.")

  await db.recording.delete({ where: { id } })
  await audit({ ownerId, action: "recording.deleted", target: id, meta: { name: recording.name } })
  return json({ ok: true })
})
