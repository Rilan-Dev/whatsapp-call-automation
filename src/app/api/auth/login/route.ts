import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { verifyPassword } from "@/lib/crypto"
import { createSession } from "@/lib/auth"
import { json, badRequest, serverError } from "@/lib/api"
import { audit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = String(body.email ?? "").trim().toLowerCase()
    const password = String(body.password ?? "")
    if (!email || !password) return badRequest("Email and password are required")

    const owner = await db.owner.findUnique({ where: { email } })
    if (!owner || !verifyPassword(password, owner.passwordHash)) {
      return badRequest("Invalid email or password")
    }
    if (owner.suspended) {
      return json({ error: "This account has been suspended by the platform admin. Please contact support." }, 403)
    }

    await createSession(owner.id)
    await audit({ ownerId: owner.id, actor: `owner:${owner.id}`, action: "owner.login", target: owner.id })
    return json({ ok: true, owner: { id: owner.id, email: owner.email, name: owner.name, businessName: owner.businessName } })
  } catch (err) {
    return serverError(err)
  }
}
