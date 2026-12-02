import { cookies } from "next/headers"
import { db } from "@/lib/db"
import { signSession, verifySessionToken } from "@/lib/crypto"
import type { PlatformAdmin } from "@prisma/client"

// ============================================================
// Platform-admin session layer. Separate cookie + separate
// namespace ("admin:<id>") so admin and tenant sessions can
// coexist in one browser without ever being confused.
// ============================================================

export const ADMIN_COOKIE = "wcs_admin_session"
const ADMIN_PREFIX = "admin:"

export async function createAdminSession(adminId: string): Promise<void> {
  const token = signSession(ADMIN_PREFIX + adminId)
  const jar = await cookies()
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 12 * 3600, // shorter-lived than tenant sessions
  })
}

export async function destroyAdminSession(): Promise<void> {
  const jar = await cookies()
  jar.delete(ADMIN_COOKIE)
}

/** Returns the authenticated PlatformAdmin, or null. */
export async function getSessionAdmin(): Promise<PlatformAdmin | null> {
  const jar = await cookies()
  const sub = verifySessionToken(jar.get(ADMIN_COOKIE)?.value)
  if (!sub?.startsWith(ADMIN_PREFIX)) return null
  return db.platformAdmin.findUnique({ where: { id: sub.slice(ADMIN_PREFIX.length) } })
}

/** Thrown by requireAdmin when there is no admin session. */
export class AdminUnauthorized extends Error {
  constructor() {
    super("AdminUnauthorized")
  }
}

/** Returns the authenticated PlatformAdmin or throws AdminUnauthorized. */
export async function requireAdmin(): Promise<PlatformAdmin> {
  const admin = await getSessionAdmin()
  if (!admin) throw new AdminUnauthorized()
  return admin
}
