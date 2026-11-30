import { db } from "@/lib/db"
import { withOwner, json } from "@/lib/api"

/** List generated monthly reports with delivery status. */
export const GET = withOwner(async (ownerId) => {
  const reports = await db.monthlyReport.findMany({
    where: { ownerId },
    orderBy: { month: "desc" },
    select: {
      id: true,
      month: true,
      totalsJson: true,
      whatsappStatus: true,
      emailStatus: true,
      generatedAt: true,
    },
  })
  return json({
    reports: reports.map((r) => ({ ...r, totals: JSON.parse(r.totalsJson), totalsJson: undefined })),
  })
})
