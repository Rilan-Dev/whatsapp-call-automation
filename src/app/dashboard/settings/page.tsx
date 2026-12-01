"use client"

import { useEffect, useState } from "react"
import { Settings, Save } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface OwnerSettings {
  name: string
  businessName: string
  email: string
  timezone: string
  whatsappNumber: string | null
  notifyEmail: string | null
  plan: string
}

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Karachi",
  "Asia/Dhaka",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
]

export default function SettingsPage() {
  const { toast } = useToast()
  const [form, setForm] = useState<OwnerSettings | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/settings")
        .then((r) => r.json())
        .then((d) => setForm(d.owner))
    }, 0)
    return () => clearTimeout(t)
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    setSaving(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not save settings", description: data.error })
        return
      }
      toast({ title: "Settings saved" })
    } finally {
      setSaving(false)
    }
  }

  if (!form)
    return (
      <div className="space-y-6">
        <Skeleton className="skeleton-shimmer h-8 w-56" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="skeleton-shimmer h-72" />
          <Skeleton className="skeleton-shimmer h-72" />
        </div>
      </div>
    )

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your business profile, delivery destinations and schedule timezone." />

      <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-primary" aria-hidden /> Business profile
            </CardTitle>
            <CardDescription>Shown on your payment form and used in message templates.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="bname">Business name</Label>
              <Input
                id="bname"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="oname">Your name</Label>
              <Input
                id="oname"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tz">Timezone (for schedules)</Label>
              <select
                id="tz"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Daily schedules run at the chosen time in this timezone.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Plan:</span>
              <Badge variant={form.plan === "PRO" ? "default" : "secondary"}>
                {form.plan === "PRO" ? "PRO - 4 cards" : "Standard - 3 cards"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Monthly data delivery (FR-6)</CardTitle>
            <CardDescription>
              Your compiled monthly payments and member details are sent automatically to this
              WhatsApp number and email address.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="wa">WhatsApp number</Label>
              <Input
                id="wa"
                type="tel"
                value={form.whatsappNumber ?? ""}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="+971 50 123 4567"
              />
              <p className="text-xs text-muted-foreground">Include the country code.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ne">Notification email</Label>
              <Input
                id="ne"
                type="email"
                value={form.notifyEmail ?? ""}
                onChange={(e) => setForm({ ...form, notifyEmail: e.target.value })}
                placeholder={form.email}
              />
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Button type="submit" disabled={saving}>
            <Save className="mr-2 h-4 w-4" aria-hidden /> {saving ? "Saving..." : "Save settings"}
          </Button>
        </div>
      </form>
    </div>
  )
}
