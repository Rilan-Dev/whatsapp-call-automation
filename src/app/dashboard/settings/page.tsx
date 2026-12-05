"use client"

import { useEffect, useState } from "react"
import { Settings, Save, MessageSquare, ShieldCheck, Send, Loader2, Unplug } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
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

interface WhatsAppStatus {
  configured: boolean
  phoneNumberId?: string
  wabaId?: string
  tokenHint?: string
  displayNumber?: string | null
  verifiedName?: string | null
  qualityRating?: string | null
  templateName?: string | null
  verifiedAt?: string | null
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
      <PageHeader title="Settings" description="Your business profile, delivery destinations, WhatsApp Business API and schedule timezone." />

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

      <WhatsAppApiCard />
    </div>
  )
}

/* ---------------- WhatsApp Business API (Meta) ---------------- */

function WhatsAppApiCard() {
  const { toast } = useToast()
  const [status, setStatus] = useState<WhatsAppStatus | null>(null)
  const [waForm, setWaForm] = useState({ phoneNumberId: "", wabaId: "", accessToken: "" })
  const [saving, setSaving] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [testTo, setTestTo] = useState("")
  const [testing, setTesting] = useState(false)
  const [showToken, setShowToken] = useState(false)
  const [template, setTemplate] = useState("")
  const [savingTemplate, setSavingTemplate] = useState(false)

  useEffect(() => {
    fetch("/api/settings/whatsapp")
      .then((r) => r.json())
      .then((d: WhatsAppStatus) => {
        setStatus(d)
        if (d.configured) {
          setWaForm((f) => ({ ...f, phoneNumberId: d.phoneNumberId ?? "", wabaId: d.wabaId ?? "" }))
          setTemplate(d.templateName ?? "")
          setTestTo("")
        }
      })
  }, [])

  async function saveAndVerify() {
    setSaving(true)
    try {
      const res = await fetch("/api/settings/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(waForm),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not save WhatsApp configuration", description: data.error, variant: "destructive" })
        return
      }
      if (data.verified) {
        toast({ title: "Meta WhatsApp connected", description: `Verified: ${data.detail}` })
        setWaForm({ ...waForm, accessToken: "" })
      } else {
        toast({ title: "Saved, but verification failed", description: data.detail, variant: "destructive" })
      }
      const r2 = await fetch("/api/settings/whatsapp").then((r) => r.json())
      setStatus(r2)
    } finally {
      setSaving(false)
    }
  }

  async function reverify() {
    setVerifying(true)
    try {
      const res = await fetch("/api/settings/whatsapp/verify", { method: "POST" })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Verification failed", description: data.error, variant: "destructive" })
        return
      }
      if (data.verified) toast({ title: "Verified", description: data.detail })
      else toast({ title: "Verification failed", description: data.detail, variant: "destructive" })
      const r2 = await fetch("/api/settings/whatsapp").then((r) => r.json())
      setStatus(r2)
    } finally {
      setVerifying(false)
    }
  }

  async function sendTest() {
    setTesting(true)
    try {
      const res = await fetch("/api/settings/whatsapp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testTo }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Test failed", description: data.error, variant: "destructive" })
        return
      }
      if (data.ok) {
        toast({
          title: data.simulated ? "Sent (simulation mode)" : "Sent via Meta Cloud API",
          description: data.detail,
        })
      } else {
        toast({ title: "The provider rejected the message", description: data.detail, variant: "destructive" })
      }
    } finally {
      setTesting(false)
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Meta WhatsApp? Messages will fall back to the simulated gateway.")) return
    await fetch("/api/settings/whatsapp", { method: "DELETE" })
    const d = await fetch("/api/settings/whatsapp").then((r) => r.json())
    setStatus(d)
    setWaForm({ phoneNumberId: "", wabaId: "", accessToken: "" })
    setTemplate("")
    toast({ title: "Disconnected", description: "Back to simulation mode." })
  }

  async function saveTemplate() {
    setSavingTemplate(true)
    try {
      const res = await fetch("/api/settings/whatsapp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateName: template }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not save template", description: data.error, variant: "destructive" })
        return
      }
      toast({
        title: data.templateName ? "Template fallback enabled" : "Template fallback cleared",
        description: data.templateName
          ? `Messages outside the 24-hour window will be sent through your "${data.templateName}" template.`
          : "Messages outside the 24-hour window will fail with Meta's 131047 error again.",
      })
      const r2 = await fetch("/api/settings/whatsapp").then((r) => r.json())
      setStatus(r2)
    } finally {
      setSavingTemplate(false)
    }
  }

  const connected = status?.configured

  return (
    <Card id="whatsapp">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4 text-primary" aria-hidden /> WhatsApp Business API (Meta)
          {connected ? (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 font-medium text-emerald-700">
              <ShieldCheck className="mr-1 h-3 w-3" aria-hidden />
              {status?.verifiedAt ? "Connected & verified" : "Connected (unverified)"}
            </Badge>
          ) : (
            <Badge variant="secondary">Simulation mode</Badge>
          )}
        </CardTitle>
        <CardDescription>
          Bring your own Meta WhatsApp Cloud API credentials and every scheduled message, payment
          reminder, confirmation and monthly report goes out through your own WhatsApp business
          number. Until then, delivery is simulated.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {connected && (
          <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Display number</p>
              <p className="font-semibold">{status?.displayNumber ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Verified name</p>
              <p className="font-semibold">{status?.verifiedName ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Quality rating</p>
              <p className="font-semibold">{status?.qualityRating ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Phone number ID</p>
              <p className="tnum font-semibold">{status?.phoneNumberId}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">WABA ID</p>
              <p className="tnum font-semibold">{status?.wabaId ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Token</p>
              <p className="font-mono font-semibold">•••• {status?.tokenHint}</p>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="wa-pnid">Phone number ID</Label>
            <Input
              id="wa-pnid"
              inputMode="numeric"
              placeholder="123456789012345"
              value={waForm.phoneNumberId}
              onChange={(e) => setWaForm({ ...waForm, phoneNumberId: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Meta Business Manager → WhatsApp → API Setup → &quot;Phone number ID&quot;: the long number directly under your
              phone number (not the WABA ID).
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wa-waba">WhatsApp Business Account ID</Label>
            <Input
              id="wa-waba"
              inputMode="numeric"
              placeholder="987654321098765"
              value={waForm.wabaId}
              onChange={(e) => setWaForm({ ...waForm, wabaId: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              The numeric WABA ID shown in API Setup (not your email or business name).
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="wa-token">Permanent access token</Label>
              {connected && (
                <button
                  type="button"
                  className="text-xs font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setShowToken((v) => !v)}
                >
                  {showToken ? "hide" : "show"}
                </button>
              )}
            </div>
            <Input
              id="wa-token"
              type="password"
              placeholder={connected ? "leave blank to keep the saved token" : "EAAG… (system user token)"}
              value={waForm.accessToken}
              onChange={(e) => setWaForm({ ...waForm, accessToken: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Encrypted at rest (AES-256-GCM). Create a system-user token with whatsapp_business_messaging permission.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={saveAndVerify} disabled={saving || !waForm.phoneNumberId || !waForm.wabaId || (!waForm.accessToken && !connected)}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="mr-2 h-4 w-4" aria-hidden />}
            {connected ? "Update & verify" : "Save & verify"}
          </Button>
          {connected && (
            <>
              <Button variant="outline" onClick={reverify} disabled={verifying}>
                {verifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                Re-verify
              </Button>
              <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={disconnect}>
                <Unplug className="mr-2 h-4 w-4" aria-hidden /> Disconnect
              </Button>
            </>
          )}
        </div>

        <Alert>
          <AlertDescription className="text-xs leading-relaxed">
            With Meta connected, messages are sent through the Cloud API to phone numbers that have
            messaged your business number within the last 24 hours (the free-form messaging window);
            outside it Meta only allows pre-approved template messages - configure one below to
            enable the automatic template fallback. Test below before relying on it.
          </AlertDescription>
        </Alert>

        {connected && (
          <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
            <Label htmlFor="wa-template">Template for messages outside the 24-hour window</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="wa-template"
                placeholder="e.g. payment_reminder (leave empty to disable)"
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
              />
              <Button variant="outline" onClick={saveTemplate} disabled={savingTemplate} className="shrink-0">
                {savingTemplate ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                Save template
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Meta only allows pre-approved template messages to members who have not messaged your
              business number in the last 24 hours. Create one template in Meta Business Manager →
              WhatsApp Manager → Message Templates (category <b>Utility</b>, language{" "}
              <b>English (en_US)</b>) whose body contains exactly one variable{" "}
              <code className="rounded bg-muted px-1">{"{{1}}"}</code> - the full message text is passed
              as that variable. Once approved, paste its name here.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Label htmlFor="wa-test">Send a test message</Label>
            <Input
              id="wa-test"
              type="tel"
              placeholder="+971 50 123 4567"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={sendTest} disabled={testing || !testTo}>
            {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Send className="mr-2 h-4 w-4" aria-hidden />}
            Send test
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
