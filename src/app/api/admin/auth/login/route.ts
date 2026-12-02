import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { verifyPassword } from "@/lib/crypto"
import { createAdminSession } from "@/lib/admin-auth"
import { json, badRequest, serverError } from "@/lib/api"
import { audit } from "@/lib/audit"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const email = String(body.email ?? "").trim().toLowerCase()
    const password = String(body.password ?? "")
    if (!email || !password) return badRequest("Email and password are required")

    const admin = await db.platformAdmin.findUnique({ where: { email } })
    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      return badRequest("Invalid admin credentials")
    }

    await createAdminSession(admin.id)
    await audit({ actor: `admin:${admin.id}`, action: "admin.login", target: admin.id, meta: { email } })
    return json({ ok: true, admin: { id: admin.id, name: admin.name, email: admin.email } })
  } catch (err) {
    return serverError(err)
  }
}
