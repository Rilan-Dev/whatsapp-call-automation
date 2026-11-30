import { NextResponse } from "next/server"
import { Unauthorized } from "@/lib/auth"

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status })
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 })
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

export function notFound(message = "Not found"): NextResponse {
  return NextResponse.json({ error: message }, { status: 404 })
}

export function serverError(err: unknown): NextResponse {
  console.error("[api]", err)
  return NextResponse.json({ error: "Internal server error" }, { status: 500 })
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

/** Origin for building absolute links (payment links in messages). */
export function requestOrigin(req: Request): string {
  const envUrl = process.env.APP_URL
  if (envUrl) return envUrl.replace(/\/$/, "")
  const proto = req.headers.get("x-forwarded-proto") ?? "http"
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000"
  return `${proto}://${host}`
}
