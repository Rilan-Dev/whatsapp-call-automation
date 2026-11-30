"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Play, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"

/**
 * The automation heartbeat. While the dashboard is open this
 * polls /api/cron/tick every 20 seconds, so due schedules,
 * pending reminders and queued messages/calls are dispatched
 * without any manual step. In production an external cron
 * calls the same endpoint with the CRON_SECRET header.
 */
export function AutoTick() {
  const { toast } = useToast()
  const [running, setRunning] = useState(false)
  const [lastTick, setLastTick] = useState<string | null>(null)
  const mounted = useRef(true)

  const tick = useCallback(
    async (manual = false) => {
      setRunning(true)
      try {
        const res = await fetch("/api/cron/tick", { method: "POST" })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "tick failed")
        if (mounted.current) {
          setLastTick(new Date().toLocaleTimeString())
          const total = (data.runsSent ?? 0) + (data.runsFailed ?? 0) + (data.broadcastsDispatched ?? 0) + (data.pendingRemindersQueued ?? 0)
          if (manual || total > 0) {
            toast({
              title: manual ? "Automation tick complete" : "Automations processed",
              description: `${data.runsSent ?? 0} sent, ${data.runsFailed ?? 0} failed, ${data.broadcastsDispatched ?? 0} broadcast items queued, ${data.pendingRemindersQueued ?? 0} reminders queued.`,
            })
          }
        }
      } catch {
        // Silent for background polls; surfaced for manual runs
        if (manual && mounted.current) {
          toast({ title: "Automation tick failed", description: "Please try again." })
        }
      } finally {
        if (mounted.current) setRunning(false)
      }
    },
    [toast]
  )

  useEffect(() => {
    mounted.current = true
    const id = setInterval(() => tick(false), 20_000)
    return () => {
      mounted.current = false
      clearInterval(id)
    }
  }, [tick])

  return (
    <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {running ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
        ) : (
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
          </span>
        )}
        <span>
          Automation engine live{lastTick ? ` - last tick ${lastTick}` : ""}
        </span>
      </div>
      <Button size="sm" variant="outline" onClick={() => tick(true)} disabled={running}>
        <Play className="mr-2 h-3.5 w-3.5" aria-hidden /> Run now
      </Button>
    </div>
  )
}
