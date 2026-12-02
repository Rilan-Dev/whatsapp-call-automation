import { db } from "@/lib/db"
import { withAdmin, json } from "@/lib/api"
import { effectiveStatus, daysUntil } from "@/lib/subscription"

/** Platform overview: tenant, subscription, revenue and activity stats. */
export const GET = withAdmin(async () => {
  const owners = await db.owner.findMany({
    include: { subscription: true, members: { select: { id: true, status: true } } },
    orderBy: { createdAt: "desc" },
  })

  const subs = owners.map((o) => o.subscription).filter(Boolean)
  const status = (s: (typeof subs)[number]) => effectiveStatus(s)
  const activeSubs = subs.filter((s) => status(s) === "ACTIVE")
  const trialSubs = subs.filter((s) => status(s) === "TRIAL")
  const expiringSoon = subs.filter((s) => {
    const st = status(s)
    return (st === "ACTIVE" || st === "TRIAL") && daysUntil(s!.expiresAt) <= 7
  })

  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  const [payments, platformPayments, runs, auditEntries] = await Promise.all([
    db.payment.findMany({ where: { status: "SUCCEEDED" }, select: { amount: true } }),
    db.platformPayment.findMany({ where: { status: "SUCCEEDED" }, orderBy: { paidAt: "desc" }, take: 8, include: { owner: { select: { businessName: true } } } }),
    db.automationRun.findMany({ where: { createdAt: { gte: monthStart } }, select: { status: true, kind: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ])

  // MRR: monthly-normalised recurring revenue of active paid subscriptions
  const mrr = activeSubs.reduce((sum, s) => {
    const per = s!.billingPeriod === "YEARLY" ? s!.amount / 12 : s!.billingPeriod === "QUARTERLY" ? s!.amount / 3 : s!.amount
    return sum + per
  }, 0)

  const tenantRevenue = payments.reduce((sum, p) => sum + p.amount, 0)
  const platformRevenue = await db.platformPayment.aggregate({
    where: { status: "SUCCEEDED" },
    _sum: { amount: true },
  })

  return json({
    totals: {
      tenants: owners.length,
      suspended: owners.filter((o) => o.suspended).length,
      activeSubscriptions: activeSubs.length,
      trialSubscriptions: trialSubs.length,
      expiredSubscriptions: subs.filter((s) => status(s) === "EXPIRED").length,
      cancelledSubscriptions: subs.filter((s) => status(s) === "CANCELLED").length,
      expiringSoon: expiringSoon.length,
      mtr: activeSubs.reduce((sum, s) => sum + s!.amount, 0), // recurring per billing cycle
      mrr,
      platformRevenue: platformRevenue._sum.amount ?? 0,
      tenantRevenue,
      members: owners.reduce((sum, o) => sum + o.members.length, 0),
    },
    runsThisMonth: {
      total: runs.length,
      sent: runs.filter((r) => r.status === "SENT" || r.status === "COMPLETED").length,
      failed: runs.filter((r) => r.status === "FAILED").length,
      subscriptionReminders: runs.filter((r) => r.kind === "SUBSCRIPTION_REMINDER").length,
    },
    recentSignups: owners.slice(0, 8).map((o) => ({
      id: o.id,
      businessName: o.businessName,
      name: o.name,
      email: o.email,
      createdAt: o.createdAt,
      status: o.subscription ? status(o.subscription) : "NONE",
    })),
    recentPayments: platformPayments.map((p) => ({
      id: p.id,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      paidAt: p.paidAt,
      businessName: p.owner.businessName,
    })),
    recentAudit: auditEntries,
    whatsapp: {
      // tenants with a live Meta Cloud API configuration
      live: await db.whatsAppConfig.count(),
    },
  })
})
