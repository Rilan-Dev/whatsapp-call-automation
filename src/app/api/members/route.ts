import { db } from "@/lib/db"
import { withOwner, json } from "@/lib/api"

/** Members (the owner's customers) with their payment status. */
export const GET = withOwner(async (ownerId) => {
  const members = await db.member.findMany({
    where: { ownerId },
    include: {
      card: true,
      payments: { orderBy: { createdAt: "desc" }, take: 3 },
    },
    orderBy: { createdAt: "desc" },
  })
  return json({ members })
})
