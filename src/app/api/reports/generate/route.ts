import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest, requestOrigin } from "@/lib/api"
import { generateMonthlyReport, deliverMonthlyReport } from "@/lib/scheduler/engine"
import { audit } from "@/lib/audit"

/**
 * FR-6: compile the monthly payments + member details, make
 * them downloadable, and deliver them automatically to the
 * owner's WhatsApp and email.
 */
export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json().catch(() => ({}))
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  if (!owner) return badRequest("Account not found")

  // Default: previous month in the owner's timezone
  const tz = owner.timezone || "UTC"
  const now = new Date()
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(now)
  const y = Number(parts.find((p) => p.type === "year")?.value)
  const m = Number(parts.find((p) => p.type === "month")?.value)
  const prev = new Date(Date.UTC(y, m - 2, 1))
  const month = body.month
    ? String(body.month).trim()
    : `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return badRequest("Month must be in YYYY-MM format")

  const result = await generateMonthlyReport(ownerId, month)
  if (!result.generated) return badRequest("Could not generate the report")

  await deliverMonthlyReport(ownerId, month)
  await audit({ ownerId, action: "report.generated", target: month })

  const report = await db.monthlyReport.findUnique({ where: { ownerId_month: { ownerId, month } } })
  return json({ ok: true, report: report ? { ...report, csvData: undefined, totals: JSON.parse(report.totalsJson) } : null })
})
