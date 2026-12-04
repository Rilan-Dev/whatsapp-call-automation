import { NextRequest } from "next/server"
import { runTick } from "@/lib/scheduler/engine"
import { json, requestOrigin } from "@/lib/api"
import { getSessionOwner } from "@/lib/auth"

/**
 * The automation tick. The dashboard polls this endpoint
 * periodically while open; in production it is called by a
 * cron / scheduler (e.g. every minute) with the CRON_SECRET
 * header. It:
 *   1. fans out due DATE (one-shot) and TIME (daily) schedules
 *   2. queues pending-payment reminders (FR-4.1)
 *   3. dispatches queued messages/calls through providers
 *   4. auto-generates + delivers monthly reports (FR-6)
 *
 * POST callers: a valid x-cron-secret header, an authenticated
 * owner session (the dashboard), or a same-origin request.
 *
 * GET callers (external cron): the x-cron-secret header or a
 * ?secret= query parameter (Vercel cron jobs cannot send
 * custom headers, so the secret rides in the URL).
 */
function cronSecretOk(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return true // no secret configured -> open (demo mode)
  const header = req.headers.get("x-cron-secret")
  if (header && header === secret) return true
  // Vercel cron jobs send "Authorization: Bearer <CRON_SECRET>"
  // automatically when CRON_SECRET is set on the project.
  const auth = req.headers.get("authorization")
  if (auth && auth === `Bearer ${secret}`) return true
  const query = req.nextUrl.searchParams.get("secret")
  if (query && query === secret) return true
  return false
}

export async function POST(req: NextRequest) {
  if (!cronSecretOk(req)) {
    const owner = await getSessionOwner()
    const referer = req.headers.get("referer") ?? ""
    const sameOrigin = referer.startsWith(requestOrigin(req))
    if (!owner && !sameOrigin) {
      return json({ error: "Unauthorized" }, 401)
    }
  }
  const result = await runTick(requestOrigin(req))
  return json({ ok: true, ...result })
}

export async function GET(req: NextRequest) {
  if (!cronSecretOk(req)) {
    return json({ error: "Unauthorized" }, 401)
  }
  const result = await runTick(requestOrigin(req))
  return json({ ok: true, ...result })
}
