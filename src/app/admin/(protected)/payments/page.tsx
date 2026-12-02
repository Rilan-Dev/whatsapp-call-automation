"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ReceiptText, Plus, Loader2, Search } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { AdminPageHeader } from "@/components/admin/page-header"
import { useToast } from "@/hooks/use-toast"

interface Payment {
  id: string
  ownerId: string
  businessName: string
  amount: number
  currency: string
  method: string
  status: string
  ref: string | null
  paidAt: string
}

interface TenantOption {
  id: string
  businessName: string
  ownerName: string
  email: string
}

const inputCls = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"

export default function AdminPaymentsPage() {
  const { toast } = useToast()
  const [payments, setPayments] = useState<Payment[] | null>(null)
  const [total, setTotal] = useState(0)
  const [tenants, setTenants] = useState<TenantOption[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState("")
  const [form, setForm] = useState({
    ownerId: "",
    amount: 12,
    currency: "USD",
    method: "MANUAL",
    status: "SUCCEEDED",
    ref: "",
  })

  const load = useCallback(() => {
    fetch("/api/admin/payments?take=200")
      .then((r) => r.json())
      .then((d) => {
        setPayments(d.payments)
        setTotal(d.total)
      })
  }, [])

  useEffect(() => {
    load()
    fetch("/api/admin/tenants")
      .then((r) => r.json())
      .then((d) => setTenants(d.tenants))
  }, [load])

  const filtered = (payments ?? []).filter(
    (p) =>
      !q ||
      p.businessName.toLowerCase().includes(q.toLowerCase()) ||
      (p.ref ?? "").toLowerCase().includes(q.toLowerCase())
  )

  async function record() {
    setBusy(true)
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerId: form.ownerId,
          amount: form.amount,
          currency: form.currency,
          method: form.method,
          status: form.status,
          ref: form.ref || undefined,
        }),
      })
      const out = await res.json()
      if (!res.ok) {
        toast({ title: "Could not record payment", description: out.error, variant: "destructive" })
        return
      }
      toast({ title: "Payment recorded" })
      setOpen(false)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Platform payments"
        description={`Subscription revenue collected from tenants. Lifetime collected: $${(Math.round(total * 100) / 100).toLocaleString("en-US")}.`}
      >
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" aria-hidden /> Record payment
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Record a platform payment</DialogTitle>
              <DialogDescription>Money the tenant paid you outside the app (bank transfer, cash, card…). To also extend their subscription window, renew from the tenant page.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-1">
              <div className="space-y-1.5">
                <Label htmlFor="pay-tenant">Tenant</Label>
                <select id="pay-tenant" className={inputCls} value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                  <option value="">Select a tenant…</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.businessName} — {t.ownerName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-amount">Amount</Label>
                  <Input id="pay-amount" type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pay-currency">Currency</Label>
                  <select id="pay-currency" className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    {["USD", "EUR", "GBP", "AED", "SAR", "INR"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pay-method">Method</Label>
                  <select id="pay-method" className={inputCls} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                    <option value="MANUAL">Manual</option>
                    <option value="BANK_TRANSFER">Bank transfer</option>
                    <option value="CARD">Card</option>
                    <option value="CASH">Cash</option>
                    <option value="ONLINE">Online</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pay-status">Status</Label>
                  <select id="pay-status" className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="SUCCEEDED">Succeeded</option>
                    <option value="FAILED">Failed</option>
                    <option value="REFUNDED">Refunded</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pay-ref">Reference (optional)</Label>
                <Input id="pay-ref" placeholder="receipt #…" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button disabled={busy || !form.ownerId || form.amount <= 0} onClick={record}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                Record payment
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </AdminPageHeader>

      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tenant or ref…" className="h-10 pl-9" aria-label="Search payments" />
      </div>

      <Card>
        <CardContent className="p-0">
          {!payments ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="skeleton-shimmer h-12" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-6 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Tenant</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Ref</th>
                    <th className="px-6 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id} className="border-b transition-colors last:border-0 hover:bg-muted/30">
                      <td className="tnum px-6 py-3">
                        {new Date(p.paidAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/admin/tenants/${p.ownerId}`} className="font-medium hover:text-primary hover:underline">
                          {p.businessName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{p.method.replace(/_/g, " ").toLowerCase()}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={
                            p.status === "SUCCEEDED"
                              ? "border-emerald-200 bg-emerald-50 font-normal text-emerald-700"
                              : p.status === "REFUNDED"
                                ? "border-amber-200 bg-amber-50 font-normal text-amber-700"
                                : "border-red-200 bg-red-50 font-normal text-red-700"
                          }
                        >
                          {p.status.toLowerCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{p.ref ?? "—"}</td>
                      <td className="tnum px-6 py-3 text-right font-semibold">
                        {p.currency} {p.amount.toLocaleString("en-US")}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-muted-foreground">
                        <ReceiptText className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" aria-hidden />
                        No platform payments recorded yet.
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
