"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  CreditCard,
  Ban,
  CheckCircle2,
  KeyRound,
  BellRing,
  Building2,
  Users,
  CalendarClock,
  Phone,
  MessageSquare,
  ReceiptText,
  Loader2,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AdminPageHeader, SubStatusBadge } from "@/components/admin/page-header"
import { useToast } from "@/hooks/use-toast"

interface TenantDetail {
  id: string
  businessName: string
  ownerName: string
  email: string
  timezone: string
  whatsappNumber: string | null
  notifyEmail: string | null
  plan: string
  suspended: boolean
  createdAt: string
  counts: { members: number; cards: number; schedules: number; recordings: number; failedRuns: number }
  form: { slug: string; published: boolean } | null
  whatsappConfig: { id: string; displayNumber: string | null; verifiedAt: string | null; verifiedName: string | null; qualityRating: string | null } | null
  subscription: {
    id: string
    status: string
    rawStatus: string
    plan: string
    amount: number
    currency: string
    billingPeriod: string
    startsAt: string
    expiresAt: string
    daysLeft: number
    notes: string | null
    lastReminderAt: string | null
  } | null
  payments: { id: string; amount: number; currency: string; method: string; status: string; ref: string | null; paidAt: string }[]
  recentRuns: { id: string; kind: string; channel: string; status: string; detail: string | null; createdAt: string }[]
}

const inputCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"

export default function AdminTenantDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { toast } = useToast()
  const [data, setData] = useState<TenantDetail | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(() => {
    fetch(`/api/admin/tenants/${id}`)
      .then((r) => r.json())
      .then((d) => d.tenant && setData(d.tenant))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="skeleton-shimmer h-20" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="skeleton-shimmer h-72" />
          <Skeleton className="skeleton-shimmer h-72" />
        </div>
      </div>
    )
  }

  async function post(path: string, body: unknown, busyKey: string, okMsg: string) {
    setBusy(busyKey)
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const out = await res.json()
      if (!res.ok) {
        toast({ title: "Action failed", description: out.error, variant: "destructive" })
        return out
      }
      toast({ title: okMsg, description: out.detail ?? out.result?.whatsapp?.detail })
      load()
      return out
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/tenants"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All tenants
      </Link>

      <AdminPageHeader title={data.businessName} description={`${data.ownerName} · ${data.email}`}>
        <div className="flex flex-wrap gap-2">
          <SubStatusBadge status={data.subscription?.status ?? "NONE"} />
          {data.suspended && <Badge variant="destructive">Suspended</Badge>}
        </div>
      </AdminPageHeader>

      {data.suspended && (
        <Alert variant="destructive">
          <AlertDescription>
            This account is suspended: login and all automation are blocked. Un-suspend to restore access.
          </AlertDescription>
        </Alert>
      )}
      {!data.suspended && data.subscription && data.subscription.status === "EXPIRED" && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
          <AlertDescription>
            Subscription expired {new Date(data.subscription.expiresAt).toLocaleDateString("en-GB")} — the tenant&apos;s
            automation runs are blocked until you record a renewal.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Subscription management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-primary" aria-hidden /> Subscription
            </CardTitle>
            <CardDescription>Create, renew or cancel this tenant&apos;s platform subscription.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.subscription ? (
              <div className="rounded-xl border bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {data.subscription.plan} plan · {data.subscription.currency} {data.subscription.amount} per{" "}
                      {data.subscription.billingPeriod.toLowerCase().replace("ly", "")}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(data.subscription.startsAt).toLocaleDateString("en-GB")} →{" "}
                      <span className={data.subscription.daysLeft <= 7 ? "font-semibold text-amber-600" : ""}>
                        {new Date(data.subscription.expiresAt).toLocaleDateString("en-GB")}
                      </span>{" "}
                      ({data.subscription.daysLeft > 0 ? `${data.subscription.daysLeft} days left` : "expired"})
                    </p>
                    {data.subscription.lastReminderAt && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Last expiry reminder: {new Date(data.subscription.lastReminderAt).toLocaleString("en-GB")}
                      </p>
                    )}
                    {data.subscription.notes && (
                      <p className="mt-1 text-xs italic text-muted-foreground">{data.subscription.notes}</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                No subscription yet — create one to grant access.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <RenewDialog
                plan={data.subscription?.plan}
                amount={data.subscription?.amount}
                currency={data.subscription?.currency ?? "USD"}
                busy={busy === "renew"}
                onSubmit={(body) => post(`/api/admin/tenants/${id}/subscription`, body, "renew", "Subscription saved")}
              />
              {data.subscription && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => post(`/api/admin/tenants/${id}/remind`, {}, "remind", "Reminder sent")}
                  >
                    {busy === "remind" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <BellRing className="mr-2 h-4 w-4" aria-hidden />}
                    Send reminder now
                  </Button>
                  {data.subscription.rawStatus !== "CANCELLED" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700"
                      disabled={busy !== null}
                      onClick={async () => {
                        if (!confirm("Cancel this subscription? Automation will be blocked for the tenant.")) return
                        await fetch(`/api/admin/subscriptions/${data.subscription!.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: "CANCELLED" }),
                        })
                        toast({ title: "Subscription cancelled" })
                        load()
                      }}
                    >
                      <Ban className="mr-2 h-4 w-4" aria-hidden /> Cancel
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy !== null}
                      onClick={async () => {
                        await fetch(`/api/admin/subscriptions/${data.subscription!.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: "ACTIVE" }),
                        })
                        toast({ title: "Subscription reactivated" })
                        load()
                      }}
                    >
                      <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden /> Reactivate
                    </Button>
                  )}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Access controls */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Access &amp; security
            </CardTitle>
            <CardDescription>Suspension blocks login and automation. Password reset takes effect immediately.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={data.suspended ? "outline" : "destructive"}
                size="sm"
                disabled={busy !== null}
                onClick={() => post(`/api/admin/tenants/${id}/suspend`, { suspended: !data.suspended }, "suspend", data.suspended ? "Tenant un-suspended" : "Tenant suspended")}
              >
                {busy === "suspend" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Ban className="mr-2 h-4 w-4" aria-hidden />}
                {data.suspended ? "Un-suspend tenant" : "Suspend tenant"}
              </Button>
              <ResetPasswordDialog
                busy={busy === "pw"}
                onSubmit={(password) => post(`/api/admin/tenants/${id}/password`, { password }, "pw", "Password reset")}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3 w-3" aria-hidden /> Members</p>
                <p className="tnum font-semibold">{data.counts.members}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><CreditCard className="h-3 w-3" aria-hidden /> Cards</p>
                <p className="tnum font-semibold">{data.counts.cards}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" aria-hidden /> Schedules</p>
                <p className="tnum font-semibold">{data.counts.schedules}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Phone className="h-3 w-3" aria-hidden /> Recordings</p>
                <p className="tnum font-semibold">{data.counts.recordings}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><MessageSquare className="h-3 w-3" aria-hidden /> Failed runs</p>
                <p className="tnum font-semibold">{data.counts.failedRuns}</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Building2 className="h-3 w-3" aria-hidden /> Timezone</p>
                <p className="truncate font-semibold" title={data.timezone}>{data.timezone}</p>
              </div>
            </div>
            <div className="space-y-1.5 rounded-xl border p-4 text-sm">
              <p className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">WhatsApp channel</span>
                {data.whatsappConfig ? (
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    Meta Cloud API {data.whatsappConfig.verifiedAt ? "· verified" : "· unverified"}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="font-normal">Simulation mode</Badge>
                )}
              </p>
              {data.whatsappConfig?.displayNumber && (
                <p className="text-xs text-muted-foreground">
                  {data.whatsappConfig.displayNumber} · quality {data.whatsappConfig.qualityRating ?? "—"}
                </p>
              )}
              <p className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Public payment form</span>
                {data.form?.published ? (
                  <a href={`/f/${data.form.slug}`} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                    /f/{data.form.slug} ↗
                  </a>
                ) : (
                  <span className="text-muted-foreground">none</span>
                )}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments + activity */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ReceiptText className="h-4 w-4 text-primary" aria-hidden /> Platform payments
            </CardTitle>
            <CardDescription>Subscription money collected from this tenant (recorded by you).</CardDescription>
          </CardHeader>
          <CardContent>
            {data.payments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No payments recorded. Record one with a renewal, or from the payments page.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Method</th>
                    <th className="pb-3 font-medium">Ref</th>
                    <th className="pb-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id} className="border-b last:border-0">
                      <td className="tnum py-2.5">{new Date(p.paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="py-2.5 text-muted-foreground">{p.method.replace(/_/g, " ").toLowerCase()}</td>
                      <td className="py-2.5 text-muted-foreground">{p.ref ?? "—"}</td>
                      <td className="tnum py-2.5 text-right font-semibold">{p.currency} {p.amount.toLocaleString("en-US")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent automation activity</CardTitle>
            <CardDescription>The tenant&apos;s last 8 automation runs (messages, calls, reminders).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recentRuns.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No automation runs yet.</p>}
            {data.recentRuns.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 border-b pb-2.5 text-sm last:border-0 last:pb-0">
                <div className="min-w-0">
                  <p className="font-medium">{r.kind.replace(/_/g, " ").toLowerCase()} ({r.channel.toLowerCase()})</p>
                  <p className="truncate text-xs text-muted-foreground" title={r.detail ?? ""}>{r.detail}</p>
                </div>
                <Badge
                  variant={r.status === "SENT" || r.status === "COMPLETED" ? "outline" : "secondary"}
                  className={
                    r.status === "SENT" || r.status === "COMPLETED"
                      ? "shrink-0 border-emerald-200 bg-emerald-50 font-normal text-emerald-700"
                      : r.status === "FAILED"
                        ? "shrink-0 border-red-200 bg-red-50 font-normal text-red-700"
                        : "shrink-0"
                  }
                >
                  {r.status.toLowerCase()}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/* ---------- Renew / create subscription dialog ---------- */

function RenewDialog({
  plan,
  amount,
  currency,
  busy,
  onSubmit,
}: {
  plan?: string
  amount?: number
  currency: string
  busy: boolean
  onSubmit: (body: unknown) => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    plan: plan ?? "STANDARD",
    billingPeriod: "MONTHLY",
    amount: amount ?? 12,
    currency,
    months: "",
    notes: "",
    recordPayment: true,
    paymentMethod: "MANUAL",
    ref: "",
  })

  useEffect(() => {
    setForm((f) => ({ ...f, plan: plan ?? f.plan, amount: amount ?? f.amount, currency }))
  }, [plan, amount, currency])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <CreditCard className="mr-2 h-4 w-4" aria-hidden /> {plan ? "Renew subscription" : "Create subscription"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{plan ? "Renew subscription" : "Create subscription"}</DialogTitle>
          <DialogDescription>
            Renewal extends the current window (or starts a new one). Recording the payment adds it to the ledger.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sub-plan">Plan</Label>
            <select
              id="sub-plan"
              className={inputCls}
              value={form.plan}
              onChange={(e) => {
                const p = e.target.value
                setForm({ ...form, plan: p, amount: p === "PRO" ? 25 : 12 })
              }}
            >
              <option value="STANDARD">Standard (3 cards)</option>
              <option value="PRO">PRO (4 cards)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-period">Billing period</Label>
            <select id="sub-period" className={inputCls} value={form.billingPeriod} onChange={(e) => setForm({ ...form, billingPeriod: e.target.value })}>
              <option value="MONTHLY">Monthly</option>
              <option value="QUARTERLY">Quarterly</option>
              <option value="YEARLY">Yearly</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-amount">Price ({form.currency})</Label>
            <Input id="sub-amount" type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-currency">Currency</Label>
            <select id="sub-currency" className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
              {["USD", "EUR", "GBP", "AED", "SAR", "INR"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-months">Window (months, optional)</Label>
            <Input id="sub-months" type="number" min={1} placeholder="period default" value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-ref">Payment ref (optional)</Label>
            <Input id="sub-ref" placeholder="receipt #…" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="sub-notes">Notes (optional)</Label>
            <Input id="sub-notes" placeholder="e.g. negotiated rate, promo…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="rounded-lg border bg-muted/30 p-3 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                checked={form.recordPayment}
                onChange={(e) => setForm({ ...form, recordPayment: e.target.checked })}
              />
              Record a platform payment for this subscription
            </label>
            {form.recordPayment && (
              <div className="mt-2">
                <Label htmlFor="pay-method" className="text-xs">Method</Label>
                <select id="pay-method" className={inputCls} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                  <option value="MANUAL">Manual</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CARD">Card</option>
                  <option value="CASH">Cash</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            disabled={busy}
            onClick={async () => {
              const out = await onSubmit({
                plan: form.plan,
                billingPeriod: form.billingPeriod,
                amount: form.amount,
                currency: form.currency,
                months: form.months === "" ? undefined : Number(form.months),
                notes: form.notes || undefined,
                recordPayment: form.recordPayment,
                paymentMethod: form.paymentMethod,
                ref: form.ref || undefined,
              })
              if (out && (out as { ok?: boolean }).ok) setOpen(false)
            }}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            {plan ? "Renew subscription" : "Create subscription"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ---------- Password reset dialog ---------- */

function ResetPasswordDialog({ busy, onSubmit }: { busy: boolean; onSubmit: (password: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState("")

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <KeyRound className="mr-2 h-4 w-4" aria-hidden /> Reset password
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Reset tenant password</DialogTitle>
          <DialogDescription>Sets a new password for the tenant&apos;s login. Share it with them securely.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-1">
          <Label htmlFor="new-pw">New password</Label>
          <Input id="new-pw" type="text" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="min 8 characters" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            disabled={busy || pw.length < 8}
            onClick={async () => {
              const out = (await onSubmit(pw)) as { ok?: boolean }
              if (out?.ok) {
                setPw("")
                setOpen(false)
              }
            }}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
            Set password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
