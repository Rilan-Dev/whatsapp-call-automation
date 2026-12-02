"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Users,
  CreditCard,
  CalendarClock,
  ArrowRight,
  ArrowUpRight,
  MessageSquare,
  PhoneCall,
  Mail,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Sparkles,
  Zap,
  Activity,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

interface Stats {
  owner: { businessName: string; plan: string; timezone: string } | null
  subscription: {
    status: string
    plan: string
    amount: number
    currency: string
    billingPeriod: string
    expiresAt: string
    daysLeft: number
  } | null
  whatsapp: { live: boolean; verified: boolean }
  form: { slug: string; provider: string; apiKeyHint: string; published: boolean } | null
  stats: {
    membersTotal: number
    membersConfirmed: number
    membersPending: number
    membersCancelled: number
    paymentsSucceeded: number
    paymentsPending: number
    revenue: number
    currency: string
    cards: number
    activeSchedules: number
    failedRuns: number
    queuedRuns: number
  }
  recentRuns: {
    id: string
    kind: string
    channel: string
    status: string
    content: string | null
    createdAt: string
    member: { name: string } | null
  }[]
  daily: { date: string; label: string; messages: number; calls: number }[]
  lastReport: { month: string; generatedAt: string } | null
}

const kindLabels: Record<string, string> = {
  SCHEDULED_BROADCAST: "Scheduled broadcast",
  PENDING_REMINDER: "Pending reminder",
  CONFIRMATION: "Payment confirmation",
  CANCELLATION: "Cancellation notice",
  APPRECIATION: "Thank-you message",
  MONTHLY_REPORT: "Monthly report",
}

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "just now"
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.floor(h / 24)} d ago`
}

function ChannelIcon({ channel }: { channel: string }) {
  if (channel === "CALL")
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
        <PhoneCall className="h-4 w-4" aria-hidden />
      </span>
    )
  if (channel === "EMAIL")
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
        <Mail className="h-4 w-4" aria-hidden />
      </span>
    )
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
      <MessageSquare className="h-4 w-4" aria-hidden />
    </span>
  )
}

function StatusPill({ status }: { status: string }) {
  if (status === "SENT" || status === "COMPLETED")
    return <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">Sent</Badge>
  if (status === "FAILED") return <Badge variant="destructive">Failed</Badge>
  if (status === "QUEUED") return <Badge variant="outline" className="text-muted-foreground">Queued</Badge>
  return <Badge variant="secondary">{status}</Badge>
}

/** Lightweight dependency-free stacked bar chart: messages vs calls per day, 14 days. */
function ActivityChart({ daily }: { daily: Stats["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.messages + d.calls))
  const total = daily.reduce((s, d) => s + d.messages + d.calls, 0)
  const hasData = total > 0

  return (
    <div>
      {hasData ? (
        <>
          <div className="flex items-baseline justify-between">
            <div>
              <p className="tnum text-3xl font-bold tracking-tight">{total}</p>
              <p className="text-xs text-muted-foreground">messages &amp; calls in the last 14 days</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden /> Messages
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden /> Calls
              </span>
            </div>
          </div>

          <div className="relative mt-5">
            <div className="flex h-40 items-end gap-1.5 sm:gap-2" role="img" aria-label="Daily automation activity for the last 14 days">
              {daily.map((d) => {
                const t = d.messages + d.calls
                const pct = (t / max) * 100
                return (
                  <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
                    {/* tooltip */}
                    <div className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs shadow-md group-hover:block">
                      <span className="font-medium">{d.label}</span>
                      <span className="text-muted-foreground"> · {d.messages} msg · {d.calls} call{d.calls === 1 ? "" : "s"}</span>
                    </div>
                    <div
                      className={cn(
                        "flex w-full flex-col justify-end overflow-hidden rounded-md transition-all",
                        t === 0 ? "bg-muted group-hover:bg-muted-foreground/20" : ""
                      )}
                      style={{ height: `${Math.max(pct, t === 0 ? 4 : 8)}%` }}
                    >
                      {d.calls > 0 && (
                        <div className="w-full bg-amber-500/80" style={{ height: `${(d.calls / t) * 100}%` }} />
                      )}
                      {d.messages > 0 && (
                        <div className="w-full bg-emerald-500/80" style={{ height: `${(d.messages / t) * 100}%` }} />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            {/* x-axis labels: first, middle, last */}
            <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
              <span>{daily[0]?.label}</span>
              <span className="hidden sm:block">{daily[7]?.label}</span>
              <span>{daily[daily.length - 1]?.label}</span>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
            <Activity className="h-5 w-5 text-muted-foreground" aria-hidden />
          </span>
          <p className="mt-3 text-sm font-medium">No activity yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Your daily messages and calls will chart here once your first schedule runs.
          </p>
          <Link href="/dashboard/schedules" className="mt-4">
            <Button size="sm" variant="outline">Create a schedule</Button>
          </Link>
        </div>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<Stats | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      const res = await fetch("/api/stats")
      if (res.ok && mounted) setData(await res.json())
    }
    load()
    const id = setInterval(load, 10_000)
    return () => {
      mounted = false
      clearInterval(id)
    }
  }, [])

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="skeleton-shimmer h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="skeleton-shimmer h-32" />
          ))}
        </div>
        <Skeleton className="skeleton-shimmer h-64" />
        <Skeleton className="skeleton-shimmer h-72" />
      </div>
    )
  }

  const s = data.stats
  const formUrl = data.form
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/f/${data.form.slug}`
    : null

  // Setup checklist (guides a brand-new account to a working automation)
  const steps = [
    { done: !!data.form, label: "Connect your payment provider", href: "/dashboard/form", cta: "Set up" },
    { done: s.cards > 0, label: "Create your subscription cards", href: "/dashboard/cards", cta: "Create" },
    { done: s.activeSchedules > 0, label: "Schedule your first message or call", href: "/dashboard/schedules", cta: "Schedule" },
    { done: s.membersTotal > 0, label: "Share your form and get members", href: "/dashboard/members", cta: "Invite" },
  ]
  const doneCount = steps.filter((x) => x.done).length
  const allDone = doneCount === steps.length

  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"

  const statCards = [
    {
      label: "Members",
      value: s.membersTotal,
      sub: `${s.membersConfirmed} confirmed · ${s.membersPending} pending`,
      icon: Users,
      chip: "bg-emerald-500/10 text-emerald-600",
      href: "/dashboard/members",
    },
    {
      label: "Confirmed payments",
      value: s.paymentsSucceeded,
      sub: s.paymentsPending > 0 ? `${s.paymentsPending} awaiting payment` : "no pending payments",
      icon: CreditCard,
      chip: "bg-sky-500/10 text-sky-600",
      href: "/dashboard/members",
    },
    {
      label: `Revenue (${s.currency})`,
      value: s.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      sub: "from confirmed payments",
      icon: Zap,
      chip: "bg-violet-500/10 text-violet-600",
      href: "/dashboard/reports",
    },
    {
      label: "Active schedules",
      value: s.activeSchedules,
      sub: `${s.queuedRuns} queued work item${s.queuedRuns === 1 ? "" : "s"}`,
      icon: CalendarClock,
      chip: "bg-amber-500/10 text-amber-600",
      href: "/dashboard/schedules",
    },
  ]

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {greeting}, {data.owner?.businessName ?? "there"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          {data.owner?.timezone ? ` · ${data.owner.timezone.replace("_", " ")}` : ""}
        </p>
      </div>

      {/* Subscription attention banner (SaaS layer) */}
      {data.subscription && (data.subscription.daysLeft <= 7 || data.subscription.status === "EXPIRED" || data.subscription.status === "CANCELLED") && (
        <Card className={data.subscription.status === "EXPIRED" || data.subscription.status === "CANCELLED" ? "border-red-200 bg-red-50/70" : "border-amber-200 bg-amber-50/70"}>
          <CardContent className="flex flex-col items-start justify-between gap-3 pt-0 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 pt-5">
              <span
                className={cn(
                  "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  data.subscription.status === "EXPIRED" || data.subscription.status === "CANCELLED" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                )}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className={cn("font-medium", data.subscription.status === "EXPIRED" || data.subscription.status === "CANCELLED" ? "text-red-800" : "text-amber-900")}>
                  {data.subscription.status === "EXPIRED"
                    ? "Your subscription has expired — automation is paused"
                    : data.subscription.status === "CANCELLED"
                      ? "Your subscription was cancelled — automation is paused"
                      : data.subscription.status === "TRIAL"
                        ? `Your free trial ends in ${data.subscription.daysLeft} day${data.subscription.daysLeft === 1 ? "" : "s"}`
                        : `Your subscription expires in ${data.subscription.daysLeft} day${data.subscription.daysLeft === 1 ? "" : "s"}`}
                </p>
                <p className="text-sm text-muted-foreground">
                  {data.subscription.plan} plan · expires{" "}
                  {new Date(data.subscription.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                  {" "}— renew with the platform admin to keep every message, call and reminder running.
                </p>
              </div>
            </div>
            <Link href="/dashboard/settings" className="shrink-0 pb-4 sm:pb-5">
              <Button variant="outline" size="sm">
                Subscription details <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Attention panel: only what needs a human */}
      {s.failedRuns > 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-start justify-between gap-3 pt-0 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 pt-5 sm:pt-5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <AlertTriangle className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="font-medium text-destructive">{s.failedRuns} automation run{s.failedRuns === 1 ? "" : "s"} need attention</p>
                <p className="text-sm text-muted-foreground">Failed message or call deliveries — review and retry.</p>
              </div>
            </div>
            <Link href="/dashboard/runs?status=FAILED" className="shrink-0 pb-4 sm:pb-5">
              <Button variant="outline" size="sm">
                Review failures <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Setup checklist */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                {allDone ? "You&apos;re all set" : "Get started"}
              </CardTitle>
              <Badge variant={allDone ? "default" : "secondary"} className="tnum">
                {doneCount}/{steps.length}
              </Badge>
            </div>
            <CardDescription>
              {allDone ? "Your automation is fully configured." : "A few steps to your first automated message."}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {/* progress bar */}
            <div className="mb-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{allDone ? "All steps complete" : "Setup progress"}</span>
                <span className="tnum">{doneCount} of {steps.length} complete</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${(doneCount / steps.length) * 100}%` }}
                />
              </div>
            </div>
            <ol className="space-y-1">
              {steps.map((step) => (
                <li key={step.label}>
                  <Link
                    href={step.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors",
                      step.done ? "text-muted-foreground" : "font-medium hover:bg-muted"
                    )}
                  >
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted-foreground/40" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">{step.label}</span>
                    {!step.done && (
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                  </Link>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* Activity chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-primary" aria-hidden /> Automation activity
            </CardTitle>
            <CardDescription>Messages and calls delivered per day</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <ActivityChart daily={data.daily ?? []} />
          </CardContent>
        </Card>
      </div>

      {/* Your payment form */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3 pt-5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CreditCard className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-semibold">Your payment form</p>
              <p className="text-sm text-muted-foreground">
                {data.form
                  ? `Live · connected to ${data.form.provider} (key •••• ${data.form.apiKeyHint})`
                  : "Not set up yet — paste your payment provider API key to create the form and link."}
              </p>
              {data.form && formUrl && (
                <div className="mt-2 flex max-w-xl flex-col gap-2 sm:flex-row">
                  <code className="flex-1 truncate rounded-md border bg-muted/60 px-3 py-1.5 text-xs" title={formUrl}>
                    {formUrl}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(formUrl)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1500)
                    }}
                  >
                    {copied ? "Copied!" : "Copy link"}
                  </Button>
                </div>
              )}
            </div>
          </div>
          {!data.form && (
            <Link href="/dashboard/form" className="shrink-0 self-start pt-5 sm:self-auto sm:pt-0">
              <Button size="sm">
                Set up payment form <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          )}
          {data.form && (
            <Link href="/dashboard/members" className="shrink-0 self-start pt-0 sm:self-auto sm:pt-0">
              <Button size="sm" variant="outline">
                View members <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => (
          <Link key={c.label} href={c.href} className="group outline-none">
            <Card className="card-elevated card-lift h-full">
              <CardContent className="pt-0">
                <div className="flex items-center justify-between pt-5">
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", c.chip)}>
                    <c.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 transition-colors group-hover:text-foreground" aria-hidden />
                </div>
                <p className="tnum mt-3 text-2xl font-bold tracking-tight">{c.value}</p>
                <p className="mt-0.5 text-sm font-medium text-muted-foreground">{c.label}</p>
                <p className="mt-1 text-xs text-muted-foreground/70">{c.sub}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Recent automation activity</CardTitle>
            <CardDescription>Latest messages, calls and reminders</CardDescription>
          </div>
          <Link href="/dashboard/runs">
            <Button variant="ghost" size="sm" className="text-primary hover:text-primary">
              View all <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="pt-0">
          {data.recentRuns.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Zap className="h-5 w-5 text-muted-foreground" aria-hidden />
              </span>
              <p className="mt-4 font-medium">No automation runs yet</p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Create a schedule and share your form link — every message, call and reminder will appear here.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Link href="/dashboard/schedules">
                  <Button size="sm" variant="outline">Create a schedule</Button>
                </Link>
                {data.form && formUrl && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(formUrl)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1500)
                    }}
                  >
                    Copy form link
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <ul className="divide-y" aria-label="Recent runs">
              {data.recentRuns.map((run) => (
                <li key={run.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <ChannelIcon channel={run.channel} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {kindLabels[run.kind] ?? run.kind}
                        {run.member && <span className="font-normal text-muted-foreground"> to {run.member.name}</span>}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={run.content ?? ""}>
                        {run.content ?? "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="hidden text-xs text-muted-foreground sm:block" title={new Date(run.createdAt).toLocaleString()}>
                      {timeAgo(run.createdAt)}
                    </span>
                    <StatusPill status={run.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
