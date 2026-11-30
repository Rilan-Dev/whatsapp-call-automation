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
 * Accepted callers: a valid x-cron-secret header, an
 * authenticated owner session (the dashboard), or a
 * same-origin request.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const provided = req.headers.get("x-cron-secret")
  if (secret && provided !== secret) {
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
  const secret = process.env.CRON_SECRET
  const provided = req.headers.get("x-cron-secret")
  if (secret && provided !== secret) {
    return json({ error: "Unauthorized" }, 401)
  }
  const result = await runTick(requestOrigin(req))
  return json({ ok: true, ...result })
}
