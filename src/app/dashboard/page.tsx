"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Users,
  UserCheck,
  Clock,
  CreditCard,
  CalendarClock,
  AlertTriangle,
  ArrowRight,
  MessageSquare,
  PhoneCall,
  Mail,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface Stats {
  owner: { businessName: string; plan: string; timezone: string } | null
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

function statusBadge(status: string) {
  if (status === "SENT" || status === "COMPLETED") return <Badge className="bg-emerald-600">{status}</Badge>
  if (status === "FAILED") return <Badge variant="destructive">{status}</Badge>
  return <Badge variant="secondary">{status}</Badge>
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
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const s = data.stats
  const formUrl = data.form ? `${typeof window !== "undefined" ? window.location.origin : ""}/f/${data.form.slug}` : null

  const statCards = [
    { label: "Members", value: s.membersTotal, sub: `${s.membersConfirmed} confirmed - ${s.membersPending} pending`, icon: Users },
    { label: "Confirmed payments", value: s.paymentsSucceeded, sub: `${s.paymentsPending} pending payment(s)`, icon: CreditCard },
    { label: `Revenue (${s.currency})`, value: s.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 }), sub: "from confirmed payments", icon: UserCheck },
    { label: "Active schedules", value: s.activeSchedules, sub: `${s.queuedRuns} queued work items`, icon: CalendarClock },
  ]

  return (
    <div className="space-y-6">
      {/* Attention panel (dsh-superagent pattern: only what needs a human) */}
      {s.failedRuns > 0 && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" aria-hidden />
              <div>
                <p className="font-medium text-destructive">{s.failedRuns} automation run(s) need attention</p>
                <p className="text-sm text-muted-foreground">Failed message or call deliveries - review and retry.</p>
              </div>
            </div>
            <Link href="/dashboard/runs?status=FAILED">
              <Button variant="outline" size="sm">
                Review failures <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Form link card (FR-1) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your payment form</CardTitle>
          <CardDescription>
            {data.form
              ? `Live - created from your payment provider API key (•••• ${data.form.apiKeyHint})`
              : "Not set up yet - paste your payment provider API key to create the form and link"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.form && formUrl ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <code className="flex-1 truncate rounded-md border bg-muted px-3 py-2 text-sm" title={formUrl}>
                {formUrl}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(formUrl)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? "Copied!" : "Copy link"}
              </Button>
            </div>
          ) : (
            <Link href="/dashboard/form">
              <Button size="sm">
                Set up payment form <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((c) => (
          <Card key={c.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <c.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
              </div>
              <p className="mt-1 text-2xl font-bold">{c.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{c.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent automation activity</CardTitle>
          <CardDescription>Latest messages, calls and reminders</CardDescription>
        </CardHeader>
        <CardContent>
          {data.recentRuns.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No automation runs yet. Create a schedule and share your form link to get started.
            </p>
          ) : (
            <ul className="divide-y max-h-96 overflow-y-auto" aria-label="Recent runs">
              {data.recentRuns.map((run) => (
                <li key={run.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium flex items-center gap-2">
                      {run.channel === "CALL" ? (
                        <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      ) : run.channel === "EMAIL" ? (
                        <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      )}
                      {kindLabels[run.kind] ?? run.kind}
                      {run.member && <span className="text-muted-foreground font-normal">to {run.member.name}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5" title={run.content ?? ""}>
                      {run.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground hidden sm:block">
                      {new Date(run.createdAt).toLocaleString()}
                    </span>
                    {statusBadge(run.status)}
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
