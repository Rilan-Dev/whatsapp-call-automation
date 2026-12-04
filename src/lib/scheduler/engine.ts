import { db } from "@/lib/db"
import { getWhatsAppProviderFor } from "@/lib/providers/whatsapp"
import { getCallProvider } from "@/lib/providers/telephony"
import { getEmailProvider } from "@/lib/providers/email"
import { materializeRecording } from "@/lib/storage"
import path from "path"
import { renderTemplate, DEFAULT_TEMPLATES } from "./templates"
import { nextDailyOccurrence, previousMonth, zonedDateString, currentMonth } from "./time"
import { automationBlocked, dueReminderTiers, effectiveStatus, reminderText } from "@/lib/subscription"
import type { Member, Payment, PaymentForm, Owner, Schedule, Recording } from "@prisma/client"

// ============================================================
// The automation engine (OpenHands automation-server pattern:
// schedule + event definitions, run history, dispatching - and
// the dsh-superagent work-item model: every message/call is a
// discrete work item with an isolated run and a recorded
// outcome; failures are visible and retryable).
// ============================================================

export interface TickResult {
  broadcastsDispatched: number
  pendingRemindersQueued: number
  runsSent: number
  runsFailed: number
  monthlyReportsGenerated: number
  subscriptionsExpired: number
  subscriptionRemindersSent: number
}

type MemberWithPayment = Member & { card?: { amount: number; currency: string } | null }
type ScheduleWithRecording = Schedule & { recording?: Recording | null }

function checkoutUrl(origin: string, formSlug: string, ref: string): string {
  return `${origin}/f/${formSlug}/checkout/${ref}`
}

/** Resolve a playable file path for a recording: database bytes are materialized into /tmp, legacy disk files are used when present. */
async function recordingAbsolutePath(rec: Recording | null | undefined): Promise<string | null> {
  if (!rec) return null
  return materializeRecording(rec, path.basename(rec.filePath))
}

/** Queue a single work item (AutomationRun) for a member. */
async function queueRun(opts: {
  ownerId: string
  scheduleId?: string | null
  memberId?: string | null
  channel: "MESSAGE" | "CALL"
  kind: string
  content: string
  scheduledFor?: Date
}) {
  return db.automationRun.create({
    data: {
      ownerId: opts.ownerId,
      scheduleId: opts.scheduleId ?? null,
      memberId: opts.memberId ?? null,
      channel: opts.channel,
      kind: opts.kind,
      content: opts.content,
      scheduledFor: opts.scheduledFor ?? new Date(),
      status: "QUEUED",
    },
  })
}

// ------------------------------------------------------------
// FR-3: due schedule fan-out (DATE one-shot, TIME daily)
// ------------------------------------------------------------

async function fanOutSchedule(
  schedule: ScheduleWithRecording,
  members: MemberWithPayment[]
): Promise<number> {
  let queued = 0
  const template = schedule.messageTemplate || DEFAULT_TEMPLATES.BROADCAST
  for (const member of members) {
    if (schedule.channel === "CALL") {
      const label = schedule.recording
        ? `Automated call playing owner's recorded voice "${schedule.recording.name}"`
        : "Automated call (no recording attached)"
      await queueRun({
        ownerId: schedule.ownerId,
        scheduleId: schedule.id,
        memberId: member.id,
        channel: "CALL",
        kind: "SCHEDULED_BROADCAST",
        content: label,
      })
    } else {
      const content = renderTemplate(template, {
        name: member.name,
        amount: member.card?.amount,
        currency: member.card?.currency,
        business: (await db.owner.findUnique({ where: { id: schedule.ownerId } }))?.businessName ?? "us",
      })
      await queueRun({
        ownerId: schedule.ownerId,
        scheduleId: schedule.id,
        memberId: member.id,
        channel: "MESSAGE",
        kind: "SCHEDULED_BROADCAST",
        content,
      })
    }
    queued++
  }
  return queued
}

async function processDueSchedules(now: Date): Promise<number> {
  let dispatched = 0

  // DATE schedules: one-shot at dateAt
  const dueDates = await db.schedule.findMany({
    where: { type: "DATE", active: true, dateAt: { lte: now } },
    include: { recording: true },
  })
  for (const schedule of dueDates) {
    const members = await db.member.findMany({
      where: { ownerId: schedule.ownerId, status: { not: "CANCELLED" } },
      include: { card: true },
    })
    dispatched += await fanOutSchedule(schedule, members)
    await db.schedule.update({
      where: { id: schedule.id },
      data: { active: false, lastRunAt: now },
    })
  }

  // TIME schedules: daily at a fixed time in the owner's timezone
  const dueTimes = await db.schedule.findMany({
    where: { type: "TIME", active: true, nextRunAt: { lte: now } },
    include: { recording: true, owner: true },
  })
  for (const schedule of dueTimes) {
    const members = await db.member.findMany({
      where: { ownerId: schedule.ownerId, status: { not: "CANCELLED" } },
      include: { card: true },
    })
    dispatched += await fanOutSchedule(schedule, members)
    const tz = schedule.owner.timezone || "UTC"
    const next = schedule.timeOfDay ? nextDailyOccurrence(schedule.timeOfDay, tz, now) : null
    await db.schedule.update({
      where: { id: schedule.id },
      data: { lastRunAt: now, nextRunAt: next },
    })
  }

  // Keep nextRunAt fresh for TIME schedules that were never computed
  const staleTimes = await db.schedule.findMany({
    where: { type: "TIME", active: true, nextRunAt: null },
    include: { owner: true },
  })
  for (const schedule of staleTimes) {
    const tz = schedule.owner.timezone || "UTC"
    const next = schedule.timeOfDay ? nextDailyOccurrence(schedule.timeOfDay, tz, now) : null
    if (next) {
      await db.schedule.update({ where: { id: schedule.id }, data: { nextRunAt: next } })
    }
  }

  return dispatched
}

// ------------------------------------------------------------
// FR-4.1: pending-payment reminders (event + tick catch-up).
// One reminder per payment (cadence is BRD open item 4).
// ------------------------------------------------------------

async function findCategoryTemplate(
  ownerId: string,
  category: "PENDING" | "CONFIRMED" | "CANCELLED"
): Promise<Schedule | null> {
  const schedules = await db.schedule.findMany({
    where: { ownerId, type: "CATEGORY", category, active: true },
    orderBy: { createdAt: "asc" },
  })
  return schedules[0] ?? null
}

async function queuePendingReminders(origin: string): Promise<number> {
  // PENDING payments that have no reminder run yet
  const pendingPayments = await db.payment.findMany({
    where: { status: "PENDING" },
    include: { member: { include: { card: true } }, owner: { include: { form: true } } },
    orderBy: { createdAt: "asc" },
    take: 200,
  })

  let queued = 0
  for (const payment of pendingPayments) {
    const existing = await db.automationRun.findFirst({
      where: { memberId: payment.memberId, kind: "PENDING_REMINDER", scheduleId: null },
    })
    // Reminder tied to this specific payment via content ref check below
    const paymentSpecific = await db.automationRun.findFirst({
      where: {
        memberId: payment.memberId,
        kind: "PENDING_REMINDER",
        content: { contains: payment.ref },
      },
    })
    if (paymentSpecific) continue
    if (existing && !paymentSpecific) {
      // An older pending reminder exists for this member; only remind once per payment
      // (skip only if that reminder was for this payment - handled above)
    }

    const owner = payment.owner
    const form = owner.form
    if (!form) continue

    // Owner's custom pending message, or the default with the payment link
    const pendingSchedule = await findCategoryTemplate(owner.id, "PENDING")
    const template =
      pendingSchedule?.messageTemplate && pendingSchedule.messageTemplate.trim().length > 0
        ? pendingSchedule.messageTemplate
        : DEFAULT_TEMPLATES.PENDING
    const link = checkoutUrl(origin, form.slug, payment.ref)
    const content = renderTemplate(template, {
      name: payment.member.name,
      amount: payment.amount,
      currency: payment.currency,
      link,
      business: owner.businessName,
    })

    await queueRun({
      ownerId: owner.id,
      memberId: payment.memberId,
      channel: "MESSAGE",
      kind: "PENDING_REMINDER",
      content: `${content} [ref:${payment.ref}]`,
    })
    queued++
  }
  return queued
}

// ------------------------------------------------------------
// FR-4.2 / FR-4.3: event handlers called from API routes
// ------------------------------------------------------------

export async function onPaymentSucceeded(payment: Payment & { member: MemberWithPayment }, origin: string): Promise<void> {
  const owner = await db.owner.findUnique({ where: { id: payment.ownerId }, include: { form: true } })
  if (!owner) return
  const confirmedSchedule = await findCategoryTemplate(owner.id, "CONFIRMED")
  const template =
    confirmedSchedule?.messageTemplate && confirmedSchedule.messageTemplate.trim().length > 0
      ? confirmedSchedule.messageTemplate
      : DEFAULT_TEMPLATES.CONFIRMED
  const content = renderTemplate(template, {
    name: payment.member.name,
    amount: payment.amount,
    currency: payment.currency,
    business: owner.businessName,
    link: owner.form ? checkoutUrl(origin, owner.form.slug, payment.ref) : undefined,
  })
  await queueRun({
    ownerId: owner.id,
    scheduleId: confirmedSchedule?.id ?? null,
    memberId: payment.memberId,
    channel: "MESSAGE",
    kind: "CONFIRMATION",
    content,
  })
}

export async function onMemberCancelled(member: Member, origin: string): Promise<void> {
  const owner = await db.owner.findUnique({ where: { id: member.ownerId }, include: { form: true } })
  if (!owner) return
  const cancelledSchedule = await findCategoryTemplate(owner.id, "CANCELLED")

  // FR-4.3: two messages - cancellation confirmation, then appreciation/thank-you
  const cancelTemplate =
    cancelledSchedule?.messageTemplate && cancelledSchedule.messageTemplate.trim().length > 0
      ? cancelledSchedule.messageTemplate
      : DEFAULT_TEMPLATES.CANCELLED
  await queueRun({
    ownerId: owner.id,
    scheduleId: cancelledSchedule?.id ?? null,
    memberId: member.id,
    channel: "MESSAGE",
    kind: "CANCELLATION",
    content: renderTemplate(cancelTemplate, { name: member.name, business: owner.businessName }),
  })
  await queueRun({
    ownerId: owner.id,
    memberId: member.id,
    channel: "MESSAGE",
    kind: "APPRECIATION",
    content: renderTemplate(DEFAULT_TEMPLATES.APPRECIATION, {
      name: member.name,
      business: owner.businessName,
    }),
  })
}

// ------------------------------------------------------------
// Dispatch queue: send queued work items through providers
// ------------------------------------------------------------

async function dispatchQueuedRuns(limit = 100): Promise<{ sent: number; failed: number; blocked: number }> {
  const queued = await db.automationRun.findMany({
    where: { status: "QUEUED" },
    include: { member: true, schedule: { include: { recording: true } } },
    orderBy: { scheduledFor: "asc" },
    take: limit,
  })

  const callProvider = getCallProvider()

  // SaaS enforcement: one lookup per tenant, then skip their runs when
  // the account is suspended or the subscription expired/cancelled.
  const tenantCache = new Map<string, { blocked: boolean; suspended: boolean }>()
  async function tenantBlocked(ownerId: string): Promise<boolean> {
    if (!tenantCache.has(ownerId)) {
      const owner = await db.owner.findUnique({ where: { id: ownerId }, include: { subscription: true } })
      const blocked = !!owner && (owner.suspended || automationBlocked(owner.subscription))
      tenantCache.set(ownerId, { blocked, suspended: !!owner?.suspended })
    }
    return tenantCache.get(ownerId)!.blocked
  }

  let sent = 0
  let failed = 0
  let blocked = 0

  for (const run of queued) {
    if (await tenantBlocked(run.ownerId)) {
      const why = tenantCache.get(run.ownerId)!.suspended
        ? "Tenant account suspended by the platform admin"
        : "Tenant subscription expired/cancelled - renew via the platform admin"
      await db.automationRun.update({
        where: { id: run.id },
        data: { status: "FAILED", detail: `Blocked: ${why}`, sentAt: new Date() },
      })
      blocked++
      failed++
      continue
    }

    const whatsapp = await getWhatsAppProviderFor(run.ownerId)
    try {
      if (run.channel === "CALL") {
        const recording = run.schedule?.recording ?? null
        const result = await callProvider.placeCall(
          run.member?.phone ?? "",
          recording?.name ?? "recording",
          await recordingAbsolutePath(recording)
        )
        await db.automationRun.update({
          where: { id: run.id },
          data: {
            status: result.ok ? "COMPLETED" : "FAILED",
            detail: result.ok
              ? `${result.detail} | timeline: ${result.timeline.map((t) => t.step).join(" -> ")}`
              : result.detail,
            sentAt: new Date(),
          },
        })
        if (result.ok) sent++
        else failed++
      } else if (run.channel === "EMAIL") {
        const owner = await db.owner.findUnique({ where: { id: run.ownerId } })
        const email = getEmailProvider()
        const result = await email.sendEmail(owner?.notifyEmail ?? "", "Your monthly report", run.content ?? "")
        await db.automationRun.update({
          where: { id: run.id },
          data: {
            status: result.ok ? "SENT" : "FAILED",
            detail: result.detail,
            sentAt: new Date(),
          },
        })
        if (result.ok) sent++
        else failed++
      } else {
        const result = await whatsapp.sendMessage(run.member?.phone ?? "", run.content ?? "")
        await db.automationRun.update({
          where: { id: run.id },
          data: { status: result.ok ? "SENT" : "FAILED", detail: result.detail, sentAt: new Date() },
        })
        if (result.ok) sent++
        else failed++
      }
    } catch (err) {
      failed++
      await db.automationRun.update({
        where: { id: run.id },
        data: { status: "FAILED", detail: `Dispatch error: ${String(err)}`, sentAt: new Date() },
      })
    }
  }
  return { sent, failed, blocked }
}

// ------------------------------------------------------------
// FR-6: monthly report compilation + auto-delivery
// ------------------------------------------------------------

export function buildCsv(rows: (string | number | null | undefined)[][], header: string[]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [header, ...rows].map((r) => r.map(esc).join(",")).join("\n")
}

export async function generateMonthlyReport(ownerId: string, month: string): Promise<{ generated: boolean }> {
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  if (!owner) return { generated: false }

  // Month window in the owner's timezone
  const tz = owner.timezone || "UTC"
  const [y, m] = month.split("-").map(Number)
  const start = new Date(Date.UTC(y, m - 1, 1))
  const end = new Date(Date.UTC(y, m, 1))

  const members = await db.member.findMany({
    where: { ownerId, createdAt: { lt: end } },
    include: { card: true },
    orderBy: { createdAt: "asc" },
  })
  const payments = await db.payment.findMany({
    where: { ownerId, createdAt: { gte: start, lt: end } },
    include: { member: true, card: true },
    orderBy: { createdAt: "asc" },
  })

  const succeeded = payments.filter((p) => p.status === "SUCCEEDED")
  const totals = {
    month,
    membersTotal: members.length,
    membersConfirmed: members.filter((mm) => mm.status === "CONFIRMED").length,
    membersPending: members.filter((mm) => mm.status === "PENDING").length,
    membersCancelled: members.filter((mm) => mm.status === "CANCELLED").length,
    paymentsTotal: payments.length,
    paymentsSucceeded: succeeded.length,
    paymentsPending: payments.filter((p) => p.status === "PENDING").length,
    revenue: succeeded.reduce((sum, p) => sum + p.amount, 0),
    currency: succeeded[0]?.currency ?? members[0]?.card?.currency ?? "USD",
  }

  const csv = buildCsv(
    payments.map((p) => [
      p.ref,
      zonedDateString(p.createdAt, tz),
      p.member.name,
      p.member.email,
      p.member.phone,
      p.card?.title ?? "",
      p.amount,
      p.currency,
      p.status,
      p.member.status,
    ]),
    [
      "Payment Ref",
      "Date",
      "Member Name",
      "Member Email",
      "Member Phone",
      "Subscription Card",
      "Amount",
      "Currency",
      "Payment Status",
      "Member Status",
    ]
  )

  await db.monthlyReport.upsert({
    where: { ownerId_month: { ownerId, month } },
    create: {
      ownerId,
      month,
      totalsJson: JSON.stringify(totals),
      csvData: csv,
      whatsappStatus: "PENDING",
      emailStatus: "PENDING",
    },
    update: { totalsJson: JSON.stringify(totals), csvData: csv, generatedAt: new Date() },
  })

  return { generated: true }
}

/** Deliver a report to the owner's WhatsApp + email (FR-6.2 / FR-6.3). */
export async function deliverMonthlyReport(ownerId: string, month: string): Promise<void> {
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  const report = await db.monthlyReport.findUnique({
    where: { ownerId_month: { ownerId, month } },
  })
  if (!owner || !report) return

  const totals = JSON.parse(report.totalsJson) as {
    membersTotal: number
    paymentsSucceeded: number
    revenue: number
    currency: string
  }
  const summary = `${owner.businessName} monthly report for ${month}: ${totals.membersTotal} members, ${totals.paymentsSucceeded} confirmed payments, ${totals.revenue} ${totals.currency} revenue. Full data attached.`

  // WhatsApp leg (tenant's own Meta Cloud API when configured - BRD open item 3)
  const whatsapp = await getWhatsAppProviderFor(ownerId)
  if (owner.whatsappNumber) {
    const r = await whatsapp.sendMessage(owner.whatsappNumber, summary)
    await db.monthlyReport.update({
      where: { id: report.id },
      data: { whatsappStatus: r.ok ? "SENT" : "FAILED" },
    })
    await db.automationRun.create({
      data: {
        ownerId,
        channel: "MESSAGE",
        kind: "MONTHLY_REPORT",
        status: r.ok ? "SENT" : "FAILED",
        content: summary,
        detail: r.detail,
        sentAt: new Date(),
      },
    })
  }

  // Email leg
  const email = getEmailProvider()
  if (owner.notifyEmail) {
    const r = await email.sendEmail(owner.notifyEmail, `Your ${month} monthly report - ${owner.businessName}`, summary)
    await db.monthlyReport.update({
      where: { id: report.id },
      data: { emailStatus: r.ok ? "SENT" : "FAILED" },
    })
    await db.automationRun.create({
      data: {
        ownerId,
        channel: "EMAIL",
        kind: "MONTHLY_REPORT",
        status: r.ok ? "SENT" : "FAILED",
        content: summary,
        detail: r.detail,
        sentAt: new Date(),
      },
    })
  }
}

/** Auto month-end generation+delivery for every owner with data (runs on tick). */
async function autoMonthlyReports(): Promise<number> {
  const owners = await db.owner.findMany({ include: { subscription: true } })
  let generated = 0
  for (const owner of owners) {
    if (owner.suspended || automationBlocked(owner.subscription)) continue
    const tz = owner.timezone || "UTC"
    const prevMonth = previousMonth(currentMonth(tz))
    const existing = await db.monthlyReport.findUnique({
      where: { ownerId_month: { ownerId: owner.id, month: prevMonth } },
    })
    if (existing) continue
    // Only auto-generate when the tenant actually had payments in that
    // month - a brand-new tenant must not receive an empty report for a
    // month it did not exist in.
    const [py, pm] = prevMonth.split("-").map(Number)
    const hasData = await db.payment.findFirst({
      where: {
        ownerId: owner.id,
        createdAt: { gte: new Date(Date.UTC(py, pm - 1, 1)), lt: new Date(Date.UTC(py, pm, 1)) },
      },
    })
    if (!hasData) continue
    await generateMonthlyReport(owner.id, prevMonth)
    await deliverMonthlyReport(owner.id, prevMonth)
    generated++
  }
  return generated
}

// ------------------------------------------------------------
// SaaS layer: tenant subscription expiry reminders (sent to the
// owner via WhatsApp + email; each tier fires once). Also keeps
// TRIAL/ACTIVE rows whose time passed flipped to EXPIRED.
// ------------------------------------------------------------

async function expireOverdueSubscriptions(): Promise<number> {
  const overdue = await db.tenantSubscription.findMany({
    where: { status: { in: ["TRIAL", "ACTIVE"] }, expiresAt: { lte: new Date() } },
  })
  for (const sub of overdue) {
    await db.tenantSubscription.update({ where: { id: sub.id }, data: { status: "EXPIRED" } })
  }
  return overdue.length
}

async function sendSubscriptionReminders(): Promise<{ sent: number; whatsappProvider: string }> {
  const subs = await db.tenantSubscription.findMany({
    where: { status: { in: ["TRIAL", "ACTIVE"] } },
    include: { owner: true },
  })
  let sent = 0
  let lastProvider = ""
  for (const sub of subs) {
    const tiers = dueReminderTiers(sub)
    if (tiers.length === 0) continue
    const text = reminderText(sub, sub.owner.businessName)

    // WhatsApp leg (the tenant's own Meta Cloud API when configured)
    if (sub.owner.whatsappNumber) {
      const whatsapp = await getWhatsAppProviderFor(sub.ownerId)
      lastProvider = whatsapp.name
      const r = await whatsapp.sendMessage(sub.owner.whatsappNumber, text)
      await db.automationRun.create({
        data: {
          ownerId: sub.ownerId,
          channel: "MESSAGE",
          kind: "SUBSCRIPTION_REMINDER",
          status: r.ok ? "SENT" : "FAILED",
          content: text,
          detail: `Subscription reminder (${tiers.join("+")} day tier) via ${r.provider}: ${r.detail}`,
          sentAt: new Date(),
        },
      })
      if (r.ok) sent++
    }

    // Email leg
    if (sub.owner.notifyEmail) {
      const email = getEmailProvider()
      const r = await email.sendEmail(
        sub.owner.notifyEmail,
        `Your CallFlow ${sub.status === "TRIAL" ? "trial" : "subscription"} expires soon - ${sub.owner.businessName}`,
        text
      )
      await db.automationRun.create({
        data: {
          ownerId: sub.ownerId,
          channel: "EMAIL",
          kind: "SUBSCRIPTION_REMINDER",
          status: r.ok ? "SENT" : "FAILED",
          content: text,
          detail: `Subscription reminder email (${tiers.join("+")} day tier): ${r.detail}`,
          sentAt: new Date(),
        },
      })
    }

    // Mark the fired tiers as sent
    const sentMap = (() => {
      try {
        return JSON.parse(sub.remindersJson || "{}") as Record<string, boolean>
      } catch {
        return {}
      }
    })()
    for (const t of tiers) sentMap[String(t)] = true
    await db.tenantSubscription.update({
      where: { id: sub.id },
      data: { remindersJson: JSON.stringify(sentMap), lastReminderAt: new Date() },
    })
  }
  return { sent, whatsappProvider: lastProvider }
}

// ------------------------------------------------------------
// The tick: run by the dashboard auto-poller and /api/cron/tick
// ------------------------------------------------------------

export async function runTick(origin: string): Promise<TickResult> {
  const now = new Date()
  const subscriptionsExpired = await expireOverdueSubscriptions()
  const broadcastsDispatched = await processDueSchedules(now)
  const pendingRemindersQueued = await queuePendingReminders(origin)
  const { sent, failed } = await dispatchQueuedRuns()
  const monthlyReportsGenerated = await autoMonthlyReports()
  const subscriptionReminders = await sendSubscriptionReminders()
  return {
    broadcastsDispatched,
    pendingRemindersQueued,
    runsSent: sent,
    runsFailed: failed,
    monthlyReportsGenerated,
    subscriptionsExpired,
    subscriptionRemindersSent: subscriptionReminders.sent,
  }
}
