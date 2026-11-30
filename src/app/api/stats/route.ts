import { db } from "@/lib/db"
import { withOwner, json } from "@/lib/api"

/** Dashboard overview stats. */
export const GET = withOwner(async (ownerId) => {
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  const [form, members, payments, cards, schedules, failedRuns, queuedRuns, recentRuns, lastReport] = await Promise.all([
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
  ])

  const succeeded = payments.filter((p) => p.status === "SUCCEEDED")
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
    lastReport: lastReport ? { month: lastReport.month, generatedAt: lastReport.generatedAt } : null,
  })
})
