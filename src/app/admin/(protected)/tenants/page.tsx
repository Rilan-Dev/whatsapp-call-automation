"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Search, Building2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { AdminPageHeader, SubStatusBadge } from "@/components/admin/page-header"

interface Tenant {
  id: string
  businessName: string
  ownerName: string
  email: string
  plan: string
  suspended: boolean
  createdAt: string
  members: number
  succeededPayments: number
  subscription: {
    status: string
    plan: string
    amount: number
    currency: string
    billingPeriod: string
    expiresAt: string
    daysLeft: number
    lastReminderAt: string | null
  } | null
  whatsapp: { live: boolean; verified: boolean }
}

export default function AdminTenantsPage() {
  const [tenants, setTenants] = useState<Tenant[] | null>(null)
  const [q, setQ] = useState("")

  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/admin/tenants")
        .then((r) => r.json())
        .then((d) => setTenants(d.tenants))
    }, 0)
    return () => clearTimeout(t)
  }, [])

  const filtered = (tenants ?? []).filter(
    (t) =>
      !q ||
      t.businessName.toLowerCase().includes(q.toLowerCase()) ||
      t.ownerName.toLowerCase().includes(q.toLowerCase()) ||
      t.email.toLowerCase().includes(q.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Tenants"
        description="Every business on the platform. Open a tenant to manage its subscription, payments, password and access."
      >
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search business, owner, email…"
            className="h-10 pl-9"
            aria-label="Search tenants"
          />
        </div>
      </AdminPageHeader>

      <Card>
        <CardContent className="p-0">
          {!tenants ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="skeleton-shimmer h-12" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-3 font-medium">Business</th>
                    <th className="px-4 py-3 font-medium">Plan / Subscription</th>
                    <th className="px-4 py-3 font-medium">Expires</th>
                    <th className="px-4 py-3 font-medium">Members</th>
                    <th className="px-4 py-3 font-medium">WhatsApp</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t) => (
                    <tr key={t.id} className="border-b transition-colors last:border-0 hover:bg-muted/30">
                      <td className="px-6 py-3">
                        <Link href={`/admin/tenants/${t.id}`} className="font-medium hover:text-primary hover:underline">
                          {t.businessName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {t.ownerName} · {t.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <SubStatusBadge status={t.subscription?.status ?? "NONE"} />
                        {t.subscription && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t.subscription.plan} · {t.subscription.currency} {t.subscription.amount}/
                            {t.subscription.billingPeriod.toLowerCase().replace("ly", "")}
                          </p>
                        )}
                      </td>
                      <td className="tnum px-4 py-3">
                        {t.subscription ? (
                          <span
                            className={
                              t.subscription.daysLeft <= 0
                                ? "font-semibold text-red-600"
                                : t.subscription.daysLeft <= 7
                                  ? "font-semibold text-amber-600"
                                  : ""
                            }
                          >
                            {new Date(t.subscription.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                        {t.subscription && (
                          <p className="text-xs text-muted-foreground">
                            {t.subscription.daysLeft > 0 ? `${t.subscription.daysLeft} days left` : "past due"}
                          </p>
                        )}
                      </td>
                      <td className="tnum px-4 py-3">{t.members}</td>
                      <td className="px-4 py-3">
                        {t.whatsapp.live ? (
                          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                            {t.whatsapp.verified ? "Meta live" : "Meta (unverified)"}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="font-normal">Simulation</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {t.suspended ? (
                          <Badge variant="destructive">Suspended</Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 font-normal text-emerald-700">Enabled</Badge>
                        )}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <Link
                          href={`/admin/tenants/${t.id}`}
                          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Manage →
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-sm text-muted-foreground">
                        <Building2 className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" aria-hidden />
                        No tenants match &quot;{q}&quot;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
