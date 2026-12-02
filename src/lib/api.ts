import { NextResponse } from "next/server"
import { Unauthorized } from "@/lib/auth"
import { AdminUnauthorized } from "@/lib/admin-auth"

// All API responses are owner-scoped and must never be cached by the browser
// (GETs like /api/recordings can otherwise be served stale after data changes).
const NO_STORE = { "Cache-Control": "no-store" }

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE })
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE })
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
}

export function notFound(message = "Not found"): NextResponse {
  return NextResponse.json({ error: message }, { status: 404, headers: NO_STORE })
}

export function serverError(err: unknown): NextResponse {
  console.error("[api]", err)
  return NextResponse.json({ error: "Internal server error" }, { status: 500, headers: NO_STORE })
}

/** Wrap an API handler with uniform auth + error handling. */
export function withOwner<T extends unknown[]>(
  handler: (ownerId: string, ...args: T) => Promise<Response>
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    try {
      const { requireOwner } = await import("@/lib/auth")
      const owner = await requireOwner()
      return await handler(owner.id, ...args)
    } catch (err) {
      if (err instanceof Unauthorized) return unauthorized()
      return serverError(err)
    }
  }
}

/** Wrap an admin API handler with platform-admin auth + error handling. */
export function withAdmin<T extends unknown[]>(
  handler: (admin: { id: string; name: string; email: string }, ...args: T) => Promise<Response>
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    try {
      const { requireAdmin } = await import("@/lib/admin-auth")
      const admin = await requireAdmin()
      return await handler(admin, ...args)
    } catch (err) {
      if (err instanceof AdminUnauthorized) return unauthorized()
      return serverError(err)
    }
  }
}

/** Origin for building absolute links (payment links in messages). */
export function requestOrigin(req: Request): string {
  const envUrl = process.env.APP_URL
  if (envUrl) return envUrl.replace(/\/$/, "")
  const proto = req.headers.get("x-forwarded-proto") ?? "http"
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000"
  return `${proto}://${host}`
}
