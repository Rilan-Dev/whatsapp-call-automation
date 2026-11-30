import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

/** FR-6.1: download the compiled monthly CSV. */
export const GET = withOwner(async (ownerId, _req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const report = await db.monthlyReport.findFirst({ where: { id, ownerId } })
  if (!report) return notFound("Report not found")

  await audit({ ownerId, action: "report.downloaded", target: report.month })
  return new Response(report.csvData, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${report.month}-payments-members.csv"`,
    },
  })
})
