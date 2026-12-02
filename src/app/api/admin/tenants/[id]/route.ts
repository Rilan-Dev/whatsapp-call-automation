import { db } from "@/lib/db"
import { withAdmin, json, notFound } from "@/lib/api"
import { effectiveStatus, daysUntil } from "@/lib/subscription"

/** One tenant: profile, subscription, platform payments, activity snapshot. */
export const GET = withAdmin(async (_admin, _req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const owner = await db.owner.findUnique({
    where: { id },
    include: {
      subscription: true,
      whatsappConfig: { select: { id: true, displayNumber: true, verifiedAt: true, verifiedName: true, qualityRating: true } },
      platformPayments: { orderBy: { paidAt: "desc" }, take: 20 },
      form: { select: { slug: true, published: true } },
      _count: {
        select: {
          members: true,
          cards: true,
          schedules: true,
          recordings: true,
          runs: { where: { status: "FAILED" } },
        },
      },
    },
  })
  if (!owner) return notFound("Tenant not found")

  const recentRuns = await db.automationRun.findMany({
    where: { ownerId: id },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, kind: true, channel: true, status: true, detail: true, createdAt: true },
  })

  return json({
    tenant: {
      id: owner.id,
      businessName: owner.businessName,
      ownerName: owner.name,
      email: owner.email,
      timezone: owner.timezone,
      whatsappNumber: owner.whatsappNumber,
      notifyEmail: owner.notifyEmail,
      plan: owner.plan,
      suspended: owner.suspended,
      createdAt: owner.createdAt,
      counts: {
        members: owner._count.members,
        cards: owner._count.cards,
        schedules: owner._count.schedules,
        recordings: owner._count.recordings,
        failedRuns: owner._count.runs,
      },
      form: owner.form,
      whatsappConfig: owner.whatsappConfig,
      subscription: owner.subscription
        ? {
            id: owner.subscription.id,
            status: effectiveStatus(owner.subscription),
            rawStatus: owner.subscription.status,
            plan: owner.subscription.plan,
            amount: owner.subscription.amount,
            currency: owner.subscription.currency,
            billingPeriod: owner.subscription.billingPeriod,
            startsAt: owner.subscription.startsAt,
            expiresAt: owner.subscription.expiresAt,
            daysLeft: daysUntil(owner.subscription.expiresAt),
            notes: owner.subscription.notes,
            lastReminderAt: owner.subscription.lastReminderAt,
          }
        : null,
      payments: owner.platformPayments.map((p) => ({
        id: p.id,
        amount: p.amount,
        currency: p.currency,
        method: p.method,
        status: p.status,
        ref: p.ref,
        paidAt: p.paidAt,
      })),
      recentRuns,
    },
  })
})
