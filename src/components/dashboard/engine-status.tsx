"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Play } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

/**
 * The automation heartbeat. While the dashboard is open this component
 * polls /api/cron/tick every 20 seconds, so due schedules, pending
 * reminders and queued messages/calls are dispatched without any manual
 * step. In production an external cron calls the same endpoint with the
 * CRON_SECRET header. Renders the compact engine pill in the header with
 * a manual "Run now" action.
 */
export function EngineStatus() {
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
          const total =
            (data.runsSent ?? 0) +
            (data.runsFailed ?? 0) +
            (data.broadcastsDispatched ?? 0) +
            (data.pendingRemindersQueued ?? 0)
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
    <div
      className="hidden items-center gap-2 rounded-full border bg-card py-1.5 pl-3 pr-1.5 sm:flex"
      title={lastTick ? `Automation engine live · last tick ${lastTick}` : "Automation engine live"}
    >
      {running ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden />
      ) : (
        <span className="live-dot h-2 w-2 rounded-full bg-primary" aria-hidden />
      )}
      <span className="text-xs font-medium text-muted-foreground">Engine live</span>
      <button
        type="button"
        onClick={() => tick(true)}
        disabled={running}
        aria-label="Run automation tick now"
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors",
          "hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <Play className="h-3 w-3" aria-hidden />
      </button>
    </div>
  )
}
