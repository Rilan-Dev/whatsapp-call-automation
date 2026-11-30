import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { nextDailyOccurrence, zonedWallClockToUtc, isValidTimezone } from "@/lib/scheduler/time"
import { audit } from "@/lib/audit"

/**
 * FR-3: schedules for WhatsApp messages and phone calls.
 * When creating a schedule the owner first chooses one of
 * three types: (1) Date, (2) Time, (3) Payment category.
 */
export const GET = withOwner(async (ownerId) => {
  const schedules = await db.schedule.findMany({
    where: { ownerId },
    include: { recording: true, _count: { select: { runs: true } } },
    orderBy: { createdAt: "desc" },
  })
  return json({ schedules })
})

export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const name = String(body.name ?? "").trim()
  const type = String(body.type ?? "").toUpperCase()
  const channel = String(body.channel ?? "MESSAGE").toUpperCase()

  if (!name) return badRequest("Schedule name is required")
  if (!["DATE", "TIME", "CATEGORY"].includes(type)) {
    return badRequest("Schedule type must be one of: date, time or payment category")
  }
  if (!["MESSAGE", "CALL"].includes(channel)) return badRequest("Channel must be MESSAGE or CALL")

  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  if (!owner) return badRequest("Account not found")
  const tz = isValidTimezone(owner.timezone) ? owner.timezone : "UTC"

  const data: Record<string, unknown> = { ownerId, name, type, channel, active: true }

  if (type === "DATE") {
    // FR-3.3: specific date + time, sent once
    const date = String(body.date ?? "").trim() // YYYY-MM-DD (owner's timezone)
    const time = String(body.time ?? "").trim() // HH:MM (owner's timezone)
    const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
    const tm = /^(\d{1,2}):(\d{2})$/.exec(time)
    if (!dm || !tm) return badRequest("A valid date (YYYY-MM-DD) and time (HH:MM) are required")
    const utc = zonedWallClockToUtc(Number(dm[1]), Number(dm[2]), Number(dm[3]), Number(tm[1]), Number(tm[2]), tz)
    if (!utc) return badRequest("That date/time does not exist in your timezone")
    data.dateAt = utc
  } else if (type === "TIME") {
    // FR-3.4: fixed time, daily message
    const time = String(body.time ?? "").trim()
    const tm = /^(\d{1,2}):(\d{2})$/.exec(time)
    if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59) return badRequest("A valid daily time (HH:MM) is required")
    data.timeOfDay = `${tm[1].padStart(2, "0")}:${tm[2]}`
    data.nextRunAt = nextDailyOccurrence(String(data.timeOfDay), tz)
  } else {
    // FR-3.5 / FR-4: payment category
    const category = String(body.category ?? "").toUpperCase()
    if (!["PENDING", "CONFIRMED", "CANCELLED"].includes(category)) {
      return badRequest("Category must be pending, confirmed or cancelled")
    }
    data.category = category
  }

  if (channel === "MESSAGE") {
    const template = body.messageTemplate ? String(body.messageTemplate).trim() : null
    data.messageTemplate = template && template.length > 0 ? template : null
  } else {
    // FR-5: call schedules use the owner's recorded voice
    const recordingId = body.recordingId ? String(body.recordingId) : null
    if (recordingId) {
      const rec = await db.recording.findFirst({ where: { id: recordingId, ownerId } })
      if (!rec) return badRequest("Recording not found")
      data.recordingId = recordingId
    }
  }

  const schedule = await db.schedule.create({ data: data as never })
  await audit({ ownerId, action: "schedule.created", target: schedule.id, meta: { type, channel, name } })
  return json({ ok: true, schedule })
})
