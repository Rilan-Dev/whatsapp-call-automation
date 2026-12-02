import { db } from "@/lib/db"
import { withOwner, json } from "@/lib/api"
import { effectiveStatus, daysUntil } from "@/lib/subscription"

/** Dashboard overview stats. */
export const GET = withOwner(async (ownerId) => {
  const owner = await db.owner.findUnique({ where: { id: ownerId }, include: { subscription: true, whatsappConfig: { select: { id: true, verifiedAt: true } } } })
  const since = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000)
  since.setHours(0, 0, 0, 0)
  const [form, members, payments, cards, schedules, failedRuns, queuedRuns, recentRuns, lastReport, dailyRuns] = await Promise.all([
    db.paymentForm.findUnique({ where: { ownerId } }),
    db.member.findMany({ where: { ownerId }, select: { status: true } }),
    db.payment.findMany({ where: { ownerId }, select: { status: true, amount: true, currency: true } }),
    db.subscriptionCard.count({ where: { ownerId } }),
    db.schedule.findMany({ where: { ownerId }, select: { active: true, type: true, nextRunAt: true } }),
    db.automationRun.count({ where: { ownerId, status: "FAILED" } }),
    db.automationRun.count({ where: { ownerId, status: "QUEUED" } }),
    db.automationRun.findMany({
      where: { ownerId },
      include: { member: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    db.monthlyReport.findFirst({ where: { ownerId }, orderBy: { generatedAt: "desc" } }),
    db.automationRun.findMany({
      where: { ownerId, createdAt: { gte: since } },
      select: { channel: true, status: true, createdAt: true },
    }),
  ])

  // Per-day activity for the last 14 days (messages vs calls)
  const daily: { date: string; label: string; messages: number; calls: number }[] = []
  const byDay = new Map<string, { messages: number; calls: number }>()
  for (const run of dailyRuns) {
    const key = run.createdAt.toISOString().slice(0, 10)
    const entry = byDay.get(key) ?? { messages: 0, calls: 0 }
    if (run.channel === "CALL") entry.calls += 1
    else entry.messages += 1
    byDay.set(key, entry)
  }
  for (let i = 0; i < 14; i++) {
    const d = new Date(since.getTime() + i * 24 * 60 * 60 * 1000)
    const key = d.toISOString().slice(0, 10)
    const entry = byDay.get(key) ?? { messages: 0, calls: 0 }
    daily.push({
      date: key,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      ...entry,
    })
  }

  const succeeded = payments.filter((p) => p.status === "SUCCEEDED")
  const sub = owner?.subscription ?? null
  return json({
    owner: owner
      ? {
          businessName: owner.businessName,
          name: owner.name,
          plan: owner.plan,
          timezone: owner.timezone,
          whatsappNumber: owner.whatsappNumber,
          notifyEmail: owner.notifyEmail,
        }
      : null,
    subscription: sub
      ? {
          status: effectiveStatus(sub),
          plan: sub.plan,
          amount: sub.amount,
          currency: sub.currency,
          billingPeriod: sub.billingPeriod,
          expiresAt: sub.expiresAt,
          daysLeft: daysUntil(sub.expiresAt),
        }
      : null,
    whatsapp: {
      live: !!owner?.whatsappConfig,
      verified: !!owner?.whatsappConfig?.verifiedAt,
    },
    form: form ? { slug: form.slug, provider: form.provider, apiKeyHint: form.apiKeyHint, published: form.published } : null,
    stats: {
      membersTotal: members.length,
      membersConfirmed: members.filter((m) => m.status === "CONFIRMED").length,
      membersPending: members.filter((m) => m.status === "PENDING").length,
      membersCancelled: members.filter((m) => m.status === "CANCELLED").length,
      paymentsSucceeded: succeeded.length,
      paymentsPending: payments.filter((p) => p.status === "PENDING").length,
      revenue: succeeded.reduce((s, p) => s + p.amount, 0),
      currency: succeeded[0]?.currency ?? "USD",
      cards,
      activeSchedules: schedules.filter((s) => s.active).length,
      failedRuns,
      queuedRuns,
    },
    recentRuns,
    daily,
    lastReport: lastReport ? { month: lastReport.month, generatedAt: lastReport.generatedAt } : null,
  })
})
