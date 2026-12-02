import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json } from "@/lib/api"
import { effectiveStatus, daysUntil } from "@/lib/subscription"

/** All tenants with subscription status, member/revenue counts; supports ?q= search. */
export const GET = withAdmin(async (_admin, req: NextRequest) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase()

  const owners = await db.owner.findMany({
    include: {
      subscription: true,
      _count: { select: { members: true, payments: { where: { status: "SUCCEEDED" } } } },
      whatsappConfig: { select: { id: true, verifiedAt: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  const rows = owners
    .filter((o) => {
      if (!q) return true
      return (
        o.businessName.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q)
      )
    })
    .map((o) => ({
      id: o.id,
      businessName: o.businessName,
      ownerName: o.name,
      email: o.email,
      plan: o.plan,
      suspended: o.suspended,
      createdAt: o.createdAt,
      members: o._count.members,
      succeededPayments: o._count.payments,
      subscription: o.subscription
        ? {
            status: effectiveStatus(o.subscription),
            plan: o.subscription.plan,
            amount: o.subscription.amount,
            currency: o.subscription.currency,
            billingPeriod: o.subscription.billingPeriod,
            expiresAt: o.subscription.expiresAt,
            daysLeft: daysUntil(o.subscription.expiresAt),
            lastReminderAt: o.subscription.lastReminderAt,
          }
        : null,
      whatsapp: o.whatsappConfig ? { live: true, verified: !!o.whatsappConfig.verifiedAt } : { live: false, verified: false },
    }))

  return json({ tenants: rows })
})
