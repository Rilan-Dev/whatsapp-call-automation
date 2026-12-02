"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { BellRing, Ban, CheckCircle2, Loader2, CalendarClock } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader, SubStatusBadge } from "@/components/admin/page-header"
import { useToast } from "@/hooks/use-toast"

interface Sub {
  id: string
  ownerId: string
  businessName: string
  ownerName: string
  email: string
  whatsappNumber: string | null
  plan: string
  status: string
  rawStatus: string
  amount: number
  currency: string
  billingPeriod: string
  expiresAt: string
  daysLeft: number
  lastReminderAt: string | null
  notes: string | null
}

const FILTERS = [
  { key: "expiring", label: "Expiring ≤7 days" },
  { key: "expired", label: "Expired / cancelled" },
  { key: "active", label: "Active & trial" },
  { key: "all", label: "All" },
] as const

type FilterKey = (typeof FILTERS)[number]["key"]

export default function AdminSubscriptionsPage() {
  const { toast } = useToast()
  const [subs, setSubs] = useState<Sub[] | null>(null)
  const [filter, setFilter] = useState<FilterKey>("expiring")
  const [busy, setBusy] = useState<string | null>(null)

  function load() {
    fetch("/api/admin/subscriptions")
      .then((r) => r.json())
      .then((d) => setSubs(d.subscriptions))
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = (subs ?? []).filter((s) => {
    if (filter === "all") return true
    if (filter === "expiring") return (s.status === "ACTIVE" || s.status === "TRIAL") && s.daysLeft <= 7 && s.daysLeft > -1000
    if (filter === "expired") return s.status === "EXPIRED" || s.status === "CANCELLED"
    return s.status === "ACTIVE" || s.status === "TRIAL"
  })

  async function remind(ownerId: string) {
    setBusy(ownerId)
    try {
      const res = await fetch(`/api/admin/tenants/${ownerId}/remind`, { method: "POST" })
      const out = await res.json()
      if (!res.ok) toast({ title: "Reminder failed", description: out.error, variant: "destructive" })
      else toast({ title: "Reminder sent", description: out.result?.whatsapp?.detail ?? "delivered" })
      load()
    } finally {
      setBusy(null)
    }
  }

  async function setStatus(sub: Sub, status: string) {
    const verb = status === "CANCELLED" ? "Cancel" : "Reactivate"
    if (status === "CANCELLED" && !confirm(`Cancel the subscription of ${sub.businessName}?`)) return
    setBusy(sub.id)
    try {
      const res = await fetch(`/api/admin/subscriptions/${sub.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        const out = await res.json()
        toast({ title: `${verb} failed`, description: out.error, variant: "destructive" })
      } else {
        toast({ title: `${verb}d subscription` })
        load()
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Subscriptions & reminders"
        description="Renewal worklist. Automatic expiry reminders go out on the automation tick at 7, 3 and 1 day(s) before expiry and on the day itself — or send one manually."
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.key}
            variant={filter === f.key ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {!subs ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="skeleton-shimmer h-12" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-3 font-medium">Tenant</th>
                    <th className="px-4 py-3 font-medium">Subscription</th>
                    <th className="px-4 py-3 font-medium">Expires</th>
                    <th className="px-4 py-3 font-medium">Reminders</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} className="border-b transition-colors last:border-0 hover:bg-muted/30">
                      <td className="px-6 py-3">
                        <Link href={`/admin/tenants/${s.ownerId}`} className="font-medium hover:text-primary hover:underline">
                          {s.businessName}
                        </Link>
                        <p className="text-xs text-muted-foreground">{s.ownerName}</p>
                      </td>
                      <td className="px-4 py-3">
                        <SubStatusBadge status={s.status} />
                        <p className="mt-1 text-xs text-muted-foreground">
                          {s.plan} · {s.currency} {s.amount}/{s.billingPeriod.toLowerCase().replace("ly", "")}
                        </p>
                      </td>
                      <td className="tnum px-4 py-3">
                        <span
                          className={
                            s.daysLeft <= 0
                              ? "font-semibold text-red-600"
                              : s.daysLeft <= 7
                                ? "font-semibold text-amber-600"
                                : ""
                          }
                        >
                          {new Date(s.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {s.daysLeft > 0 ? `${s.daysLeft} days left` : `${Math.abs(s.daysLeft)} days past`}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {s.lastReminderAt ? (
                          <>
                            <p className="text-xs">last {new Date(s.lastReminderAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
                            <p className="text-xs text-muted-foreground">{s.whatsappNumber ?? "no WhatsApp on file"}</p>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">never · {s.whatsappNumber ?? "no WhatsApp"}</span>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy !== null || !s.whatsappNumber}
                            title={s.whatsappNumber ? "Send expiry reminder now" : "Tenant has no WhatsApp number on file"}
                            onClick={() => remind(s.ownerId)}
                          >
                            {busy === s.ownerId ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                            ) : (
                              <BellRing className="mr-2 h-4 w-4" aria-hidden />
                            )}
                            Remind
                          </Button>
                          {s.status !== "CANCELLED" ? (
                            <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" disabled={busy !== null} onClick={() => setStatus(s, "CANCELLED")}>
                              <Ban className="mr-2 h-4 w-4" aria-hidden /> Cancel
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => setStatus(s, "ACTIVE")}>
                              <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden /> Reactivate
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-muted-foreground">
                        <CalendarClock className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" aria-hidden />
                        Nothing here — every subscription in this view is healthy.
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
