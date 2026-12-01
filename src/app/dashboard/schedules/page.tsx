"use client"

import { useCallback, useEffect, useState } from "react"
import { CalendarClock, Plus, Trash2, Play, Pause, MessageSquare, PhoneCall } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface ScheduleItem {
  id: string
  name: string
  type: string
  channel: string
  dateAt: string | null
  timeOfDay: string | null
  category: string | null
  messageTemplate: string | null
  active: boolean
  lastRunAt: string | null
  nextRunAt: string | null
  recording: { id: string; name: string } | null
  _count: { runs: number }
}

interface RecordingItem {
  id: string
  name: string
}

const typeLabels: Record<string, string> = {
  DATE: "One-time (date)",
  TIME: "Daily (time)",
  CATEGORY: "Payment category",
}

const categoryLabels: Record<string, string> = {
  PENDING: "Pending payments",
  CONFIRMED: "Confirmed payments",
  CANCELLED: "Cancelled memberships",
}

export default function SchedulesPage() {
  const { toast } = useToast()
  const [schedules, setSchedules] = useState<ScheduleItem[]>([])
  const [recordings, setRecordings] = useState<RecordingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  // Form state - step 1: type, step 2: details
  const [form, setForm] = useState({
    name: "",
    type: "",
    channel: "MESSAGE",
    date: "",
    time: "",
    category: "",
    messageTemplate: "",
    recordingId: "",
  })

  const load = useCallback(async () => {
    const [sRes, rRes] = await Promise.all([fetch("/api/schedules"), fetch("/api/recordings")])
    const sData = await sRes.json()
    const rData = await rRes.json()
    setSchedules(sData.schedules ?? [])
    setRecordings(rData.recordings ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    const t = setTimeout(load, 0)
    return () => clearTimeout(t)
  }, [load])

  const typeChosen = form.type !== ""

  async function createSchedule(e: React.FormEvent) {
    e.preventDefault()
    const payload: Record<string, unknown> = {
      name: form.name,
      type: form.type,
      channel: form.channel,
    }
    if (form.type === "DATE") {
      payload.date = form.date
      payload.time = form.time
    } else if (form.type === "TIME") {
      payload.time = form.time
    } else {
      payload.category = form.category
    }
    if (form.channel === "MESSAGE") payload.messageTemplate = form.messageTemplate || null
    else payload.recordingId = form.recordingId || null

    const res = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (!res.ok) {
      toast({ title: "Could not create schedule", description: data.error })
      return
    }
    toast({ title: "Schedule created", description: "It will run automatically at the scheduled time." })
    setOpen(false)
    setForm({ name: "", type: "", channel: "MESSAGE", date: "", time: "", category: "", messageTemplate: "", recordingId: "" })
    load()
  }

  async function toggle(s: ScheduleItem) {
    const res = await fetch(`/api/schedules/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !s.active }),
    })
    if (!res.ok) {
      const data = await res.json()
      toast({ title: "Could not update schedule", description: data.error })
      return
    }
    load()
  }

  async function remove(id: string) {
    const res = await fetch(`/api/schedules/${id}`, { method: "DELETE" })
    if (!res.ok) {
      const data = await res.json()
      toast({ title: "Could not delete schedule", description: data.error })
      return
    }
    toast({ title: "Schedule deleted" })
    load()
  }

  function describe(s: ScheduleItem): string {
    if (s.type === "DATE") return `Once on ${s.dateAt ? new Date(s.dateAt).toLocaleString() : "-"}`
    if (s.type === "TIME") return `Every day at ${s.timeOfDay} (your timezone)`
    if (s.type === "CATEGORY") return `When payment status: ${categoryLabels[s.category ?? ""] ?? s.category}`
    return ""
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title="Schedules" description="Schedule WhatsApp messages and phone calls by date, by time, or by payment category - the system sends them automatically at the scheduled times." />
        <Button onClick={() => setOpen(true)} size="sm">
          <Plus className="mr-2 h-4 w-4" aria-hidden /> New schedule
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="skeleton-shimmer h-16" />
          <Skeleton className="skeleton-shimmer h-16" />
          <Skeleton className="skeleton-shimmer h-16" />
        </div>
      ) : schedules.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <CalendarClock className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No schedules yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              Create your first schedule - pick a type: date, time, or payment category.
            </p>
            <Button onClick={() => setOpen(true)} size="sm">
              <Plus className="mr-2 h-4 w-4" aria-hidden /> Create schedule
            </Button>
          </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {schedules.map((s) => (
            <Card key={s.id} className={s.active ? "" : "opacity-60"}>
              <CardContent className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{s.name}</p>
                    <Badge variant="outline">
                      {s.channel === "CALL" ? (
                        <>
                          <PhoneCall className="mr-1 h-3 w-3" aria-hidden /> Call
                        </>
                      ) : (
                        <>
                          <MessageSquare className="mr-1 h-3 w-3" aria-hidden /> Message
                        </>
                      )}
                    </Badge>
                    <Badge variant="secondary">{typeLabels[s.type]}</Badge>
                    {s.channel === "CALL" && s.recording && (
                      <span className="text-xs text-muted-foreground">
                        voice: {s.recording.name}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{describe(s)}</p>
                  {s.type === "CATEGORY" && s.messageTemplate && (
                    <p className="text-xs text-muted-foreground mt-1 truncate max-w-xl" title={s.messageTemplate}>
                      Custom message: {s.messageTemplate}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {s.lastRunAt ? `Last run: ${new Date(s.lastRunAt).toLocaleString()}` : "Never run"}
                    {s.nextRunAt && s.active ? ` - Next: ${new Date(s.nextRunAt).toLocaleString()}` : ""}
                    {` - ${s._count.runs} work item(s)`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => toggle(s)}>
                    {s.active ? (
                      <>
                        <Pause className="mr-1 h-3.5 w-3.5" aria-hidden /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="mr-1 h-3.5 w-3.5" aria-hidden /> Activate
                      </>
                    )}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(s.id)}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">Delete</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>New schedule</DialogTitle>
            <DialogDescription>
              First choose one of the three schedule types, then the channel and details.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createSchedule} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="sname">Schedule name</Label>
              <Input
                id="sname"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Daily 9 AM reminder"
              />
            </div>

            {/* Step 1: type */}
            <div className="space-y-2">
              <Label>Schedule type</Label>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Schedule type">
                {[
                  { value: "DATE", label: "1. Date", hint: "One-time" },
                  { value: "TIME", label: "2. Time", hint: "Daily" },
                  { value: "CATEGORY", label: "3. Category", hint: "Payment status" },
                ].map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={form.type === t.value}
                    onClick={() => setForm({ ...form, type: t.value })}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors",
                      form.type === t.value ? "border-primary bg-primary/5" : "hover:bg-muted"
                    )}
                  >
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className="text-xs text-muted-foreground">{t.hint}</p>
                  </button>
                ))}
              </div>
            </div>

            {typeChosen && (
              <>
                {/* Step 2: channel */}
                <div className="space-y-2">
                  <Label>Channel</Label>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Channel">
                    {[
                      { value: "MESSAGE", label: "WhatsApp message" },
                      { value: "CALL", label: "Phone call (recorded voice)" },
                    ].map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        role="radio"
                        aria-checked={form.channel === c.value}
                        onClick={() => setForm({ ...form, channel: c.value })}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border p-3 text-left transition-colors",
                          form.channel === c.value ? "border-primary bg-primary/5" : "hover:bg-muted"
                        )}
                      >
                        {c.value === "MESSAGE" ? (
                          <MessageSquare className="h-4 w-4 shrink-0" aria-hidden />
                        ) : (
                          <PhoneCall className="h-4 w-4 shrink-0" aria-hidden />
                        )}
                        <span className="text-sm font-medium">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Type-specific inputs */}
                {form.type === "DATE" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="sdate">Date</Label>
                      <Input
                        id="sdate"
                        type="date"
                        required
                        value={form.date}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="stime">Time</Label>
                      <Input
                        id="stime"
                        type="time"
                        required
                        value={form.time}
                        onChange={(e) => setForm({ ...form, time: e.target.value })}
                      />
                    </div>
                  </div>
                )}
                {form.type === "TIME" && (
                  <div className="space-y-2">
                    <Label htmlFor="sdailytime">Daily time</Label>
                    <Input
                      id="sdailytime"
                      type="time"
                      required
                      value={form.time}
                      onChange={(e) => setForm({ ...form, time: e.target.value })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Sent every day at this fixed time (in your account timezone).
                    </p>
                  </div>
                )}
                {form.type === "CATEGORY" && (
                  <div className="space-y-2">
                    <Label htmlFor="scategory">Payment category</Label>
                    <select
                      id="scategory"
                      required
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      <option value="">Choose a category...</option>
                      <option value="PENDING">Pending - reminder with payment link</option>
                      <option value="CONFIRMED">Confirmed - payment confirmation</option>
                      <option value="CANCELLED">Cancelled - cancellation + thank-you</option>
                    </select>
                    <p className="text-xs text-muted-foreground">
                      These messages are sent automatically when a member's payment status changes.
                    </p>
                  </div>
                )}

                {/* Channel-specific inputs */}
                {form.channel === "MESSAGE" ? (
                  <div className="space-y-2">
                    <Label htmlFor="stemplate">Message (optional custom message)</Label>
                    <Textarea
                      id="stemplate"
                      rows={3}
                      value={form.messageTemplate}
                      onChange={(e) => setForm({ ...form, messageTemplate: e.target.value })}
                      placeholder={
                        form.type === "CATEGORY" && form.category === "PENDING"
                          ? "Custom pending message - leave empty to use the default reminder with the payment link. Placeholders: {{name}} {{amount}} {{currency}} {{link}} {{business}}"
                          : "Placeholders: {{name}} {{amount}} {{currency}} {{link}} {{business}} - leave empty for the default message."
                      }
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="srecording">Recorded voice</Label>
                    <select
                      id="srecording"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={form.recordingId}
                      onChange={(e) => setForm({ ...form, recordingId: e.target.value })}
                    >
                      <option value="">No recording (silent call)</option>
                      {recordings.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground">
                      The call plays your recording, then hangs up automatically. Upload recordings
                      under Recordings.
                    </p>
                  </div>
                )}
              </>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!typeChosen || !form.name}>
                Create schedule
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
