import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json } from "@/lib/api"

/** Recent audit log entries (platform actions, filterable by action prefix). */
export const GET = withAdmin(async (_admin, req: NextRequest) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase()
  const take = Math.min(Number(req.nextUrl.searchParams.get("take") ?? 150), 300)

  const entries = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take,
  })

  const owners = await db.owner.findMany({ select: { id: true, businessName: true, email: true } })
  const ownerMap = new Map(owners.map((o) => [o.id, o]))

  return json({
    entries: entries
      .filter((e) => !q || e.action.toLowerCase().includes(q) || (ownerMap.get(e.ownerId ?? "")?.businessName ?? "").toLowerCase().includes(q))
      .map((e) => ({
        id: e.id,
        actor: e.actor,
        ownerId: e.ownerId,
        businessName: ownerMap.get(e.ownerId ?? "")?.businessName ?? null,
        action: e.action,
        target: e.target,
        meta: e.meta,
        createdAt: e.createdAt,
      })),
  })
})
