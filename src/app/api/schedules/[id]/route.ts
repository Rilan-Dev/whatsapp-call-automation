import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

export const PATCH = withOwner(async (ownerId, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const body = await req.json()
  const schedule = await db.schedule.findFirst({ where: { id, ownerId } })
  if (!schedule) return notFound("Schedule not found")

  const data: Record<string, unknown> = {}
  if (body.active !== undefined) {
    data.active = Boolean(body.active)
    if (body.active && schedule.type === "TIME" && !schedule.nextRunAt) {
      const { nextDailyOccurrence } = await import("@/lib/scheduler/time")
      const owner = await db.owner.findUnique({ where: { id: ownerId } })
      data.nextRunAt = nextDailyOccurrence(schedule.timeOfDay ?? "09:00", owner?.timezone ?? "UTC")
    }
  }
  if (body.name !== undefined) data.name = String(body.name).trim()

  const updated = await db.schedule.update({ where: { id }, data })
  await audit({ ownerId, action: "schedule.updated", target: id, meta: data as Record<string, unknown> })
  return json({ ok: true, schedule: updated })
})

export const DELETE = withOwner(async (ownerId, _req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const schedule = await db.schedule.findFirst({ where: { id, ownerId } })
  if (!schedule) return notFound("Schedule not found")

  await db.schedule.delete({ where: { id } })
  await audit({ ownerId, action: "schedule.deleted", target: id, meta: { name: schedule.name } })
  return json({ ok: true })
})
