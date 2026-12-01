"use client"

import { useCallback, useEffect, useState } from "react"
import { Users, Ban, RefreshCw } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface PaymentItem {
  id: string
  ref: string
  amount: number
  currency: string
  status: string
  createdAt: string
}

interface MemberItem {
  id: string
  name: string
  email: string
  phone: string
  status: string
  createdAt: string
  card: { title: string; amount: number; currency: string } | null
  payments: PaymentItem[]
}

function statusBadge(status: string) {
  if (status === "CONFIRMED") return <Badge className="bg-emerald-600">Confirmed</Badge>
  if (status === "CANCELLED") return <Badge variant="destructive">Cancelled</Badge>
  return <Badge variant="secondary">Pending</Badge>
}

export default function MembersPage() {
  const { toast } = useToast()
  const [members, setMembers] = useState<MemberItem[]>([])
  const [loading, setLoading] = useState(true)
  const [cancelTarget, setCancelTarget] = useState<MemberItem | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch("/api/members")
    const data = await res.json()
    setMembers(data.members ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function cancelMember() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const res = await fetch(`/api/members/${cancelTarget.id}/cancel`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not cancel member", description: data.error })
        return
      }
      toast({
        title: "Membership cancelled",
        description: "The cancellation confirmation and thank-you messages are queued automatically.",
      })
      setCancelTarget(null)
      load()
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title="Members" description="Your customers from the payment flow, with their payment status. Cancelling a membership sends the automated cancellation confirmation and thank-you messages." />
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="skeleton-shimmer h-14" />
          <Skeleton className="skeleton-shimmer h-14" />
          <Skeleton className="skeleton-shimmer h-14" />
          <Skeleton className="skeleton-shimmer h-14" />
        </div>
      ) : members.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Users className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No members yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Share your payment form link - members appear here as soon as they submit the form.
            </p>
          </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">All members ({members.length})</CardTitle>
            <CardDescription>Latest submissions first</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-[32rem] overflow-y-auto -mx-2">
              <ul className="divide-y px-2">
                {members.map((m) => (
                  <li key={m.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{m.name}</p>
                        {statusBadge(m.status)}
                        {m.card && (
                          <span className="text-xs text-muted-foreground">
                            {m.card.title} - {m.card.amount} {m.card.currency}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {m.phone} - {m.email}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Joined {new Date(m.createdAt).toLocaleDateString()}
                        {m.payments.length > 0 &&
                          ` - ${m.payments.length} payment attempt(s), latest ${m.payments[0].status.toLowerCase()}`}
                      </p>
                    </div>
                    {m.status !== "CANCELLED" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive shrink-0"
                        onClick={() => setCancelTarget(m)}
                      >
                        <Ban className="mr-1 h-3.5 w-3.5" aria-hidden /> Cancel membership
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      <AlertDialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this membership?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget?.name}&apos;s membership will be marked as cancelled. The system will
              automatically send a cancellation confirmation message followed by an appreciation
              (thank-you) message.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep membership</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={cancelling}
              onClick={(e) => {
                e.preventDefault()
                cancelMember()
              }}
            >
              {cancelling ? "Cancelling..." : "Cancel membership"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
