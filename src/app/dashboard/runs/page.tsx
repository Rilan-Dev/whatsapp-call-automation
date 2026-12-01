"use client"

import { useCallback, useEffect, useState } from "react"
import { History, RotateCcw, MessageSquare, PhoneCall, Mail } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface RunItem {
  id: string
  channel: string
  kind: string
  status: string
  content: string | null
  detail: string | null
  createdAt: string
  sentAt: string | null
  member: { name: string; phone: string } | null
  schedule: { name: string; type: string } | null
}

const kindLabels: Record<string, string> = {
  SCHEDULED_BROADCAST: "Scheduled broadcast",
  PENDING_REMINDER: "Pending reminder",
  CONFIRMATION: "Payment confirmation",
  CANCELLATION: "Cancellation notice",
  APPRECIATION: "Thank-you message",
  MONTHLY_REPORT: "Monthly report",
}

const filters = [
  { value: "", label: "All" },
  { value: "QUEUED", label: "Queued" },
  { value: "SENT", label: "Sent" },
  { value: "COMPLETED", label: "Calls completed" },
  { value: "FAILED", label: "Failed" },
]

export default function RunsPage() {
  const { toast } = useToast()
  const [runs, setRuns] = useState<RunItem[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("")

  const load = useCallback(async () => {
    const qs = filter ? `?status=${filter}` : ""
    const res = await fetch(`/api/runs${qs}`)
    const data = await res.json()
    setRuns(data.runs ?? [])
    setLoading(false)
  }, [filter])

  useEffect(() => {
    const t = setTimeout(load, 0)
    const id = setInterval(load, 15_000)
    return () => {
      clearTimeout(t)
      clearInterval(id)
    }
  }, [load])

  async function retry(id: string) {
    const res = await fetch(`/api/runs/${id}/retry`, { method: "POST" })
    const data = await res.json()
    if (!res.ok) {
      toast({ title: "Retry failed", description: data.error })
      return
    }
    toast({ title: "Run retried", description: data.run?.status === "FAILED" ? "Still failing - check the detail." : "Delivered successfully." })
    load()
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Automation Runs" description="Every automated message and call, with its outcome - your run history. Failed runs can be retried from here." />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter runs">
        {filters.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => {
              setLoading(true)
              setFilter(f.value)
            }}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              filter === f.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="skeleton-shimmer h-12" />
          <Skeleton className="skeleton-shimmer h-12" />
          <Skeleton className="skeleton-shimmer h-12" />
          <Skeleton className="skeleton-shimmer h-12" />
        </div>
      ) : runs.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <History className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No runs found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Runs appear here as soon as schedules fire or payment events trigger messages.
            </p>
          </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{runs.length} run(s)</CardTitle>
            <CardDescription>Newest first - refreshes every 15 seconds</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-[36rem] overflow-y-auto -mx-2">
              <ul className="divide-y px-2">
                {runs.map((run) => (
                  <li key={run.id} className="py-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium flex items-center gap-2 flex-wrap">
                          {run.channel === "CALL" ? (
                            <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          ) : run.channel === "EMAIL" ? (
                            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          )}
                          {kindLabels[run.kind] ?? run.kind}
                          {run.member && (
                            <span className="text-muted-foreground font-normal">to {run.member.name}</span>
                          )}
                          {run.schedule && (
                            <span className="text-muted-foreground font-normal text-xs">
                              ({run.schedule.name})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 break-words">{run.content}</p>
                        {run.detail && (
                          <p
                            className={cn(
                              "text-xs mt-1 break-words",
                              run.status === "FAILED" ? "text-destructive" : "text-muted-foreground"
                            )}
                          >
                            {run.detail}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {run.sentAt ? `Sent ${new Date(run.sentAt).toLocaleString()}` : `Queued at ${new Date(run.createdAt).toLocaleString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {run.status === "SENT" && <Badge className="bg-emerald-600">Sent</Badge>}
                        {run.status === "COMPLETED" && <Badge className="bg-emerald-600">Completed</Badge>}
                        {run.status === "QUEUED" && <Badge variant="secondary">Queued</Badge>}
                        {run.status === "FAILED" && (
                          <>
                            <Badge variant="destructive">Failed</Badge>
                            <Button size="sm" variant="outline" onClick={() => retry(run.id)}>
                              <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden /> Retry
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
