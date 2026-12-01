"use client"

import { useCallback, useEffect, useState } from "react"
import { FileDown, Download, RefreshCw, MessageSquare, Mail } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface ReportItem {
  id: string
  month: string
  totals: {
    membersTotal: number
    membersConfirmed: number
    membersPending: number
    membersCancelled: number
    paymentsTotal: number
    paymentsSucceeded: number
    paymentsPending: number
    revenue: number
    currency: string
  }
  whatsappStatus: string
  emailStatus: string
  generatedAt: string
}

function deliveryBadge(status: string) {
  if (status === "SENT") return <Badge className="bg-emerald-600">Sent</Badge>
  if (status === "FAILED") return <Badge variant="destructive">Failed</Badge>
  return <Badge variant="secondary">Pending</Badge>
}

export default function ReportsPage() {
  const { toast } = useToast()
  const [reports, setReports] = useState<ReportItem[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch("/api/reports")
    const data = await res.json()
    setReports(data.reports ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function generate() {
    setGenerating(true)
    try {
      const res = await fetch("/api/reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not generate report", description: data.error })
        return
      }
      toast({
        title: "Monthly report ready",
        description: "Compiled and delivered to your WhatsApp and email (simulated delivery in V1).",
      })
      load()
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title="Monthly Data" description="Your payments and member details, compiled every month. Download the CSV any time - the same data is also delivered automatically to your WhatsApp and email." />
        <Button onClick={generate} disabled={generating} size="sm">
          <RefreshCw className={generating ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} aria-hidden />
          {generating ? "Compiling..." : "Compile last month now"}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="skeleton-shimmer h-14" />
          <Skeleton className="skeleton-shimmer h-14" />
        </div>
      ) : reports.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <FileDown className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No monthly reports yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              Reports are compiled automatically when a month ends (once you have payment data), or
              you can compile the previous month right now.
            </p>
            <Button onClick={generate} disabled={generating} size="sm">
              {generating ? "Compiling..." : "Compile last month now"}
            </Button>
          </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{r.month} report</CardTitle>
                    <CardDescription>
                      Generated {new Date(r.generatedAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <a href={`/api/reports/${r.id}/download`}>
                    <Button size="sm" variant="outline">
                      <Download className="mr-2 h-4 w-4" aria-hidden /> Download CSV
                    </Button>
                  </a>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Members</p>
                    <p className="text-lg font-semibold">{r.totals.membersTotal}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.totals.membersConfirmed} confirmed - {r.totals.membersPending} pending
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Payments</p>
                    <p className="text-lg font-semibold">{r.totals.paymentsSucceeded}</p>
                    <p className="text-xs text-muted-foreground">
                      of {r.totals.paymentsTotal} attempts confirmed
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Revenue</p>
                    <p className="text-lg font-semibold">
                      {r.totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-muted-foreground">{r.totals.currency}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1.5">Auto-delivery</p>
                    <div className="flex flex-col gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden /> WhatsApp
                        {deliveryBadge(r.whatsappStatus)}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs">
                        <Mail className="h-3.5 w-3.5" aria-hidden /> Email
                        {deliveryBadge(r.emailStatus)}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
