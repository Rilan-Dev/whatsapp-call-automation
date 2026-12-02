import { db } from "@/lib/db"
import { withAdmin, json } from "@/lib/api"
import { effectiveStatus, daysUntil } from "@/lib/subscription"

/** All tenant subscriptions with live status (for the reminders/renewal worklist). */
export const GET = withAdmin(async () => {
  const subs = await db.tenantSubscription.findMany({
    include: { owner: { select: { id: true, businessName: true, name: true, email: true, whatsappNumber: true } } },
    orderBy: { expiresAt: "asc" },
  })

  return json({
    subscriptions: subs.map((s) => ({
      id: s.id,
      ownerId: s.ownerId,
      businessName: s.owner.businessName,
      ownerName: s.owner.name,
      email: s.owner.email,
      whatsappNumber: s.owner.whatsappNumber,
      plan: s.plan,
      status: effectiveStatus(s),
      rawStatus: s.status,
      amount: s.amount,
      currency: s.currency,
      billingPeriod: s.billingPeriod,
      startsAt: s.startsAt,
      expiresAt: s.expiresAt,
      daysLeft: daysUntil(s.expiresAt),
      lastReminderAt: s.lastReminderAt,
      notes: s.notes,
    })),
  })
})
