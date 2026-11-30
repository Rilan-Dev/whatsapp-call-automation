import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json } from "@/lib/api"

/**
 * Run history (work items): every automated message and call
 * with its outcome. The dashboard attention panel surfaces
 * failures from here.
 */
export const GET = withOwner(async (ownerId, req: NextRequest) => {
  const url = new URL(req.url)
  const status = url.searchParams.get("status")
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 200)

  const runs = await db.automationRun.findMany({
    where: status ? { ownerId, status: status.toUpperCase() } : { ownerId },
    include: { member: { select: { name: true, phone: true } }, schedule: { select: { name: true, type: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  })
  return json({ runs })
})
