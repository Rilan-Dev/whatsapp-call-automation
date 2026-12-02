import { db } from "@/lib/db"
import { getWhatsAppProviderFor } from "@/lib/providers/whatsapp"
import { getEmailProvider } from "@/lib/providers/email"
import { audit } from "@/lib/audit"
import type { TenantSubscription } from "@prisma/client"

// ============================================================
// Tenant subscription helpers - the SaaS layer shared by the
// owner app, the platform admin and the automation engine.
// ============================================================

export const PLAN_LABELS: Record<string, string> = {
  STANDARD: "Standard",
  PRO: "PRO",
}

export const PLAN_DEFAULT_PRICES: Record<string, { amount: number; currency: string }> = {
  STANDARD: { amount: 12, currency: "USD" },
  PRO: { amount: 25, currency: "USD" },
}

export const BILLING_PERIOD_MONTHS: Record<string, number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  YEARLY: 12,
}

export const TRIAL_DAYS = 14
/** Days before expiry a reminder is sent (each tier fires once). */
export const REMINDER_TIERS = [7, 3, 1, 0]

/** The tenant's subscription row, with a live status roll-up (never mutates here). */
export async function getTenantSubscription(ownerId: string): Promise<TenantSubscription | null> {
  return db.tenantSubscription.findUnique({ where: { ownerId } })
}

export function daysUntil(expiresAt: Date): number {
  return Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000)
}

/** Effective status: ACTIVE/TRIAL go EXPIRED once expiresAt passes. */
export function effectiveStatus(sub: TenantSubscription | null): "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED" | "NONE" {
  if (!sub) return "NONE"
  if (sub.status === "CANCELLED") return "CANCELLED"
  if (sub.expiresAt.getTime() <= Date.now()) return "EXPIRED"
  return sub.status as "TRIAL" | "ACTIVE"
}

/** Automation is blocked for expired or cancelled tenants (and owners suspended by the admin). */
export function automationBlocked(sub: TenantSubscription | null): boolean {
  const s = effectiveStatus(sub)
  return s === "EXPIRED" || s === "CANCELLED"
}

/** Create a fresh trial subscription on signup (SaaS onboarding). */
export async function createTrialSubscription(ownerId: string): Promise<TenantSubscription> {
  const expiresAt = new Date(Date.now() + TRIAL_DAYS * 86_400_000)
  return db.tenantSubscription.create({
    data: {
      ownerId,
      plan: "STANDARD",
      status: "TRIAL",
      amount: 0,
      currency: "USD",
      billingPeriod: "MONTHLY",
      startsAt: new Date(),
      expiresAt,
    },
  })
}

export function reminderText(sub: TenantSubscription, businessName: string): string {
  const label = sub.status === "TRIAL" ? "free trial" : "subscription"
  const plan = PLAN_LABELS[sub.plan] ?? sub.plan
  const date = sub.expiresAt.toISOString().slice(0, 10)
  return (
    `Hello ${businessName}, this is a reminder from CallFlow. ` +
    `Your ${label} (${plan} plan, ${sub.amount} ${sub.currency} per ${sub.billingPeriod.toLowerCase().replace("ly", "")}) ` +
    `expires on ${date}. Renew with the platform admin to keep your WhatsApp message and call automations running.`
  )
}

/** Tiers (7/3/1/0 days before expiry) that still need a reminder. */
export function dueReminderTiers(sub: TenantSubscription): number[] {
  const left = daysUntil(sub.expiresAt)
  let sent: Record<string, boolean> = {}
  try {
    sent = JSON.parse(sub.remindersJson || "{}")
  } catch {
    sent = {}
  }
  return REMINDER_TIERS.filter((t) => left <= t && !sent[String(t)])
}

// ------------------------------------------------------------
// Admin-facing subscription operations (used by /api/admin/*)
// ------------------------------------------------------------

export async function createOrRenewSubscription(opts: {
  ownerId: string
  plan: string
  amount: number
  currency: string
  billingPeriod: string
  months?: number // custom window (defaults to the billing period)
  notes?: string
  createdByAdminId: string
  actor: string
}): Promise<TenantSubscription> {
  const months = opts.months && opts.months > 0 ? opts.months : BILLING_PERIOD_MONTHS[opts.billingPeriod] ?? 1
  const existing = await db.tenantSubscription.findUnique({ where: { ownerId: opts.ownerId } })

  // Renewals stack on the remaining paid window; new subs start now.
  const base = existing && existing.expiresAt.getTime() > Date.now() && existing.status !== "CANCELLED" ? existing.expiresAt : new Date()
  const expiresAt = new Date(base.getTime() + months * 30 * 86_400_000)

  const sub = await db.tenantSubscription.upsert({
    where: { ownerId: opts.ownerId },
    create: {
      ownerId: opts.ownerId,
      plan: opts.plan,
      status: "ACTIVE",
      amount: opts.amount,
      currency: opts.currency,
      billingPeriod: opts.billingPeriod,
      startsAt: new Date(),
      expiresAt,
      notes: opts.notes ?? null,
      createdByAdminId: opts.createdByAdminId,
      remindersJson: "{}",
    },
    update: {
      plan: opts.plan,
      status: "ACTIVE",
      amount: opts.amount,
      currency: opts.currency,
      billingPeriod: opts.billingPeriod,
      startsAt: existing?.status === "CANCELLED" ? new Date() : existing?.startsAt ?? new Date(),
      expiresAt,
      cancelledAt: null,
      notes: opts.notes ?? existing?.notes ?? null,
      createdByAdminId: opts.createdByAdminId,
      remindersJson: "{}",
      lastReminderAt: null,
    },
  })

  // Keep the tenant's feature plan in sync (PRO unlocks the 4th card)
  await db.owner.update({
    where: { id: opts.ownerId },
    data: { plan: opts.plan },
  })

  await audit({
    ownerId: opts.ownerId,
    actor: opts.actor,
    action: "subscription.renewed",
    target: sub.id,
    meta: { plan: opts.plan, amount: opts.amount, currency: opts.currency, billingPeriod: opts.billingPeriod, months, expiresAt: expiresAt.toISOString() },
  })

  return sub
}

export async function setSubscriptionStatus(
  subId: string,
  status: "TRIAL" | "ACTIVE" | "EXPIRED" | "CANCELLED",
  actor: string
): Promise<TenantSubscription | null> {
  const sub = await db.tenantSubscription.update({
    where: { id: subId },
    data: { status, cancelledAt: status === "CANCELLED" ? new Date() : null },
  })
  await audit({ ownerId: sub.ownerId, actor, action: "subscription.status", target: subId, meta: { status } })
  return sub
}

/** Send an expiry reminder to a tenant right now (admin "Send reminder" button). */
export async function sendSubscriptionReminderNow(
  ownerId: string,
  actor: string
): Promise<{ whatsapp: { ok: boolean; detail: string }; email: { ok: boolean; detail: string } } | null> {
  const owner = await db.owner.findUnique({ where: { id: ownerId }, include: { subscription: true } })
  if (!owner?.subscription) return null
  const text = reminderText(owner.subscription, owner.businessName)

  let waResult = { ok: false, detail: "No WhatsApp number on file" }
  if (owner.whatsappNumber) {
    const whatsapp = await getWhatsAppProviderFor(ownerId)
    const r = await whatsapp.sendMessage(owner.whatsappNumber, text)
    waResult = { ok: r.ok, detail: r.detail }
    await db.automationRun.create({
      data: {
        ownerId,
        channel: "MESSAGE",
        kind: "SUBSCRIPTION_REMINDER",
        status: r.ok ? "SENT" : "FAILED",
        content: text,
        detail: `Manual subscription reminder via ${r.provider}: ${r.detail}`,
        sentAt: new Date(),
      },
    })
  }

  let mailResult = { ok: false, detail: "No notification email on file" }
  if (owner.notifyEmail) {
    const email = getEmailProvider()
    const r = await email.sendEmail(owner.notifyEmail, `Your CallFlow subscription expires soon - ${owner.businessName}`, text)
    mailResult = { ok: r.ok, detail: r.detail }
    await db.automationRun.create({
      data: {
        ownerId,
        channel: "EMAIL",
        kind: "SUBSCRIPTION_REMINDER",
        status: r.ok ? "SENT" : "FAILED",
        content: text,
        detail: `Manual subscription reminder email: ${r.detail}`,
        sentAt: new Date(),
      },
    })
  }

  await db.tenantSubscription.update({
    where: { ownerId },
    data: { lastReminderAt: new Date() },
  })
  await audit({ ownerId, actor, action: "subscription.reminder_sent", target: ownerId, meta: { whatsapp: waResult.ok, email: mailResult.ok } })

  return { whatsapp: waResult, email: mailResult }
}
