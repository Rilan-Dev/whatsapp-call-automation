import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { isValidTimezone } from "@/lib/scheduler/time"
import { audit } from "@/lib/audit"

export const GET = withOwner(async (ownerId) => {
  const owner = await db.owner.findUnique({
    where: { id: ownerId },
    select: {
      name: true,
      businessName: true,
      email: true,
      timezone: true,
      whatsappNumber: true,
      notifyEmail: true,
      plan: true,
    },
  })
  return json({ owner })
})

/** Update owner profile: WhatsApp number + email used for monthly data delivery (FR-6). */
export const PATCH = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const data: Record<string, unknown> = {}

  if (body.businessName !== undefined) {
    const v = String(body.businessName).trim()
    if (!v) return badRequest("Business name cannot be empty")
    data.businessName = v
  }
  if (body.name !== undefined) {
    const v = String(body.name).trim()
    if (!v) return badRequest("Name cannot be empty")
    data.name = v
  }
  if (body.whatsappNumber !== undefined) {
    const v = String(body.whatsappNumber).trim()
    if (v && v.replace(/\D/g, "").length < 7) return badRequest("WhatsApp number must include the country code")
    data.whatsappNumber = v || null
  }
  if (body.notifyEmail !== undefined) {
    const v = String(body.notifyEmail).trim().toLowerCase()
    if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return badRequest("Notification email is not valid")
    data.notifyEmail = v || null
  }
  if (body.timezone !== undefined) {
    const v = String(body.timezone).trim()
    if (!isValidTimezone(v)) return badRequest("Invalid timezone")
    data.timezone = v
  }

  const owner = await db.owner.update({ where: { id: ownerId }, data })
  await audit({ ownerId, action: "settings.updated", target: ownerId, meta: { fields: Object.keys(data) } })
  return json({
    ok: true,
    owner: {
      name: owner.name,
      businessName: owner.businessName,
      timezone: owner.timezone,
      whatsappNumber: owner.whatsappNumber,
      notifyEmail: owner.notifyEmail,
    },
  })
})
