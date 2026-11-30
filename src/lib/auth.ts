import { cookies } from "next/headers"
import { db } from "@/lib/db"
import { signSession as signSessionToken, verifySessionToken } from "@/lib/crypto"
import type { Owner } from "@prisma/client"

export const SESSION_COOKIE = "wcs_session"

export async function createSession(ownerId: string): Promise<void> {
  const token = signSessionToken(ownerId)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 3600,
  })
}

export async function destroySession(): Promise<void> {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
}

/** Returns the authenticated Owner, or null. */
export async function getSessionOwner(): Promise<Owner | null> {
  const jar = await cookies()
  const ownerId = verifySessionToken(jar.get(SESSION_COOKIE)?.value)
  if (!ownerId) return null
  return db.owner.findUnique({ where: { id: ownerId } })
}

/** Thrown by requireOwner when there is no session. */
export class Unauthorized extends Error {
  constructor() {
    super("Unauthorized")
  }
}

/** Returns the authenticated Owner or throws Unauthorized (use in API routes with the helper below). */
export async function requireOwner(): Promise<Owner> {
  const owner = await getSessionOwner()
  if (!owner) throw new Unauthorized()
  return owner
}
