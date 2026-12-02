import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { hashPassword } from "@/lib/crypto"
import { createSession } from "@/lib/auth"
import { json, badRequest, serverError } from "@/lib/api"
import { isValidTimezone } from "@/lib/scheduler/time"
import { createTrialSubscription } from "@/lib/subscription"
import { audit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = String(body.email ?? "").trim().toLowerCase()
    const password = String(body.password ?? "")
    const name = String(body.name ?? "").trim()
    const businessName = String(body.businessName ?? "").trim()
    const timezone = String(body.timezone ?? "UTC").trim()

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return badRequest("A valid email is required")
    if (password.length < 8) return badRequest("Password must be at least 8 characters")
    if (!name) return badRequest("Your name is required")
    if (!businessName) return badRequest("Your business name is required")
    if (!isValidTimezone(timezone)) return badRequest("Invalid timezone")

    const existing = await db.owner.findUnique({ where: { email } })
    if (existing) return badRequest("An account with this email already exists")

    const owner = await db.owner.create({
      data: {
        email,
        passwordHash: hashPassword(password),
        name,
        businessName,
        timezone,
        notifyEmail: email,
      },
    })

    // SaaS onboarding: every tenant starts on a 14-day trial subscription
    await createTrialSubscription(owner.id)

    await createSession(owner.id)
    await audit({ ownerId: owner.id, actor: `owner:${owner.id}`, action: "owner.signup", target: owner.id, meta: { email } })

    return json({ ok: true, owner: { id: owner.id, email: owner.email, name: owner.name, businessName: owner.businessName } })
  } catch (err) {
    return serverError(err)
  }
}
