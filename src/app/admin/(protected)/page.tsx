"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Building2,
  CreditCard,
  Hourglass,
  TrendingUp,
  Users,
  AlertTriangle,
  ReceiptText,
  ArrowRight,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader, SubStatusBadge } from "@/components/admin/page-header"
import { useToast } from "@/hooks/use-toast"

interface Stats {
  totals: {
    tenants: number
    suspended: number
    activeSubscriptions: number
    trialSubscriptions: number
    expiredSubscriptions: number
    cancelledSubscriptions: number
    expiringSoon: number
    mtr: number
    mrr: number
    platformRevenue: number
    tenantRevenue: number
    members: number
  }
  runsThisMonth: { total: number; sent: number; failed: number; subscriptionReminders: number }
  recentSignups: { id: string; businessName: string; name: string; email: string; createdAt: string; status: string }[]
  recentPayments: { id: string; amount: number; currency: string; method: string; paidAt: string; businessName: string }[]
  recentAudit: { id: string; actor: string | null; action: string; target: string | null; createdAt: string }[]
  whatsapp: { live: number }
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ElementType
  label: string
  value: string
  sub: string
  tone: string
}) {
  return (
    <Card className="card-elevated">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="tnum mt-1.5 text-2xl font-bold tracking-tight">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
          </div>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AdminOverviewPage() {
  const { toast } = useToast()
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/admin/stats")
        .then((r) => r.json())
        .then(setStats)
        .catch(() => toast({ title: "Could not load stats" }))
    }, 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!stats) {
    return (
      <div className="space-y-6">
        <Skeleton className="skeleton-shimmer h-20" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="skeleton-shimmer h-28" />
          ))}
        </div>
        <Skeleton className="skeleton-shimmer h-64" />
      </div>
    )
  }

  const t = stats.totals
  const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US")

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Platform overview"
        description="Tenants, subscriptions, platform revenue and automation activity across the whole SaaS."
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Building2} label="Tenants" value={String(t.tenants)} sub={`${t.suspended} suspended · ${t.members} members total`} tone="bg-primary/10 text-primary" />
        <StatCard icon={CreditCard} label="Active subscriptions" value={String(t.activeSubscriptions)} sub={`${t.trialSubscriptions} trials · ${t.expiringSoon} expiring in ≤7 days`} tone="bg-emerald-100 text-emerald-700" />
        <StatCard icon={TrendingUp} label="MRR (normalised)" value={`$${fmt(t.mrr)}`} sub={`$${fmt(t.mtr)} per billing cycle · ${stats.whatsapp.live} live Meta WhatsApp`} tone="bg-blue-100 text-blue-700" />
        <StatCard icon={ReceiptText} label="Platform revenue" value={`$${fmt(t.platformRevenue)}`} sub={`$${fmt(t.tenantRevenue)} processed for tenants`} tone="bg-amber-100 text-amber-700" />
      </div>

      {/* Attention row */}
      {(t.expiringSoon > 0 || t.expiredSubscriptions > 0 || t.suspended > 0) && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
            <span className="flex items-center gap-2 font-medium text-amber-900">
              <AlertTriangle className="h-4 w-4" aria-hidden /> Needs attention
            </span>
            {t.expiringSoon > 0 && (
              <Link href="/admin/subscriptions" className="text-amber-900 underline-offset-4 hover:underline">
                {t.expiringSoon} subscription{t.expiringSoon > 1 ? "s" : ""} expiring within 7 days
              </Link>
            )}
            {t.expiredSubscriptions > 0 && (
              <Link href="/admin/subscriptions" className="text-red-800 underline-offset-4 hover:underline">
                {t.expiredSubscriptions} expired — automations blocked
              </Link>
            )}
            {t.suspended > 0 && (
              <Link href="/admin/tenants" className="text-amber-900 underline-offset-4 hover:underline">
                {t.suspended} suspended tenant{t.suspended > 1 ? "s" : ""}
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Recent signups */}
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" aria-hidden /> Recent tenants
            </CardTitle>
            <Link href="/admin/tenants" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              All tenants <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-3 font-medium">Business</th>
                  <th className="pb-3 font-medium">Owner</th>
                  <th className="pb-3 font-medium">Subscription</th>
                  <th className="pb-3 text-right font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentSignups.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2.5 font-medium">
                      <Link href={`/admin/tenants/${s.id}`} className="hover:text-primary hover:underline">
                        {s.businessName}
                      </Link>
                    </td>
                    <td className="py-2.5 text-muted-foreground">{s.name}</td>
                    <td className="py-2.5">
                      <SubStatusBadge status={s.status} />
                    </td>
                    <td className="tnum py-2.5 text-right text-muted-foreground">
                      {new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Latest audit */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Latest activity</CardTitle>
            <Link href="/admin/audit" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.recentAudit.slice(0, 7).map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-3 border-b pb-2.5 text-sm last:border-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.action}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.actor ?? "system"}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(a.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent platform payments */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="h-4 w-4 text-primary" aria-hidden /> Recent subscription payments
          </CardTitle>
          <Link href="/admin/payments" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Payment ledger <ArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentPayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No subscription payments recorded yet — record one from a tenant&apos;s page.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-3 font-medium">Tenant</th>
                  <th className="pb-3 font-medium">Method</th>
                  <th className="pb-3 font-medium">When</th>
                  <th className="pb-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentPayments.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="py-2.5 font-medium">{p.businessName}</td>
                    <td className="py-2.5 text-muted-foreground">{p.method.replace(/_/g, " ").toLowerCase()}</td>
                    <td className="py-2.5 text-muted-foreground">
                      {new Date(p.paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                    </td>
                    <td className="tnum py-2.5 text-right font-semibold">
                      {p.currency} {p.amount.toLocaleString("en-US")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
