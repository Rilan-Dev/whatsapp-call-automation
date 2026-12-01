"use client"

import { useCallback, useEffect, useState } from "react"
import { Layers, Plus, Lock, Pencil, Trash2, Sparkles } from "lucide-react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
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
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface CardItem {
  id: string
  title: string
  description: string | null
  amount: number
  currency: string
  active: boolean
}

export default function CardsPage() {
  const { toast } = useToast()
  const [cards, setCards] = useState<CardItem[]>([])
  const [plan, setPlan] = useState("STANDARD")
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editCard, setEditCard] = useState<CardItem | null>(null)
  const [unlockOpen, setUnlockOpen] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [newCard, setNewCard] = useState({ title: "", description: "", amount: "", currency: "USD" })

  const load = useCallback(async () => {
    const res = await fetch("/api/cards")
    const data = await res.json()
    setCards(data.cards ?? [])
    setPlan(data.plan ?? "STANDARD")
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const unlocked = plan === "PRO"
  const canCreate = cards.length < 4 && (cards.length < 3 || unlocked)

  async function createCard(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newCard, amount: Number(newCard.amount) }),
    })
    const data = await res.json()
    if (!res.ok) {
      toast({ title: "Could not create card", description: data.error })
      return
    }
    toast({ title: "Card created", description: "It now appears on your payment form." })
    setCreateOpen(false)
    setNewCard({ title: "", description: "", amount: "", currency: "USD" })
    load()
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editCard) return
    const res = await fetch(`/api/cards/${editCard.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editCard),
    })
    const data = await res.json()
    if (!res.ok) {
      toast({ title: "Could not update card", description: data.error })
      return
    }
    toast({ title: "Card updated" })
    setEditCard(null)
    load()
  }

  async function deleteCard(id: string) {
    const res = await fetch(`/api/cards/${id}`, { method: "DELETE" })
    if (!res.ok) {
      const data = await res.json()
      toast({ title: "Could not delete card", description: data.error })
      return
    }
    toast({ title: "Card deleted" })
    load()
  }

  async function toggleActive(card: CardItem) {
    const res = await fetch(`/api/cards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !card.active }),
    })
    if (!res.ok) {
      const data = await res.json()
      toast({ title: "Could not update card", description: data.error })
      return
    }
    load()
  }

  async function unlockFourth() {
    setUnlocking(true)
    try {
      const res = await fetch("/api/cards/unlock", { method: "POST" })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Unlock failed", description: data.error })
        return
      }
      toast({
        title: "4th card unlocked",
        description: `Charged $${data.charged.amount} one-time (simulated platform payment). You can now create a 4th card.`,
      })
      setUnlockOpen(false)
      load()
    } finally {
      setUnlocking(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title="Subscription Cards" description="Members choose their subscription amount from these cards on your payment form. Up to 3 cards are standard; the 4th is a one-time unlock." />
        <div className="flex items-center gap-2">
          <Badge variant={unlocked ? "default" : "secondary"}>
            {unlocked ? "PRO - 4 cards available" : `Standard - ${cards.length}/3 cards used`}
          </Badge>
          {canCreate ? (
            <Button onClick={() => setCreateOpen(true)} size="sm">
              <Plus className="mr-2 h-4 w-4" aria-hidden /> New card
            </Button>
          ) : cards.length < 4 && !unlocked ? (
            <Button onClick={() => setUnlockOpen(true)} size="sm" variant="outline">
              <Lock className="mr-2 h-4 w-4" aria-hidden /> Unlock 4th card
            </Button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="skeleton-shimmer h-40" />
          <Skeleton className="skeleton-shimmer h-40" />
          <Skeleton className="skeleton-shimmer h-40" />
        </div>
      ) : cards.length === 0 ? (
        <Card>
          <CardContent>
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Layers className="h-5 w-5 text-muted-foreground" aria-hidden />
            </span>
            <p className="font-medium">No subscription cards yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">
              Create your first card - it will show up on your payment form immediately.
            </p>
            <Button onClick={() => setCreateOpen(true)} size="sm">
              <Plus className="mr-2 h-4 w-4" aria-hidden /> Create your first card
            </Button>
          </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card, i) => (
            <Card key={card.id} className={card.active ? "" : "opacity-60"}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{card.title}</CardTitle>
                  {i === 3 && <Badge className="bg-emerald-600">4th card</Badge>}
                </div>
                <CardDescription>{card.description || "No description"}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {card.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}{" "}
                  <span className="text-sm font-normal text-muted-foreground">{card.currency}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {card.active ? "Shown on the payment form" : "Hidden from the payment form"}
                </p>
              </CardContent>
              <CardFooter className="gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditCard(card)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden /> Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => toggleActive(card)}>
                  {card.active ? "Hide" : "Show"}
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteCard(card.id)}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">Delete</span>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* 4th-card rule explainer */}
      <Card className="border-dashed">
        <CardContent className="pt-6 flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-primary mt-0.5" aria-hidden />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">How the card limits work</p>
            <p className="mt-1">
              Cards 1-3 are included as standard. If you want a 4th card, you pay an additional fixed
              amount set by the platform owner (one-time, simulated checkout in V1). The 4th card is
              only offered after the payment is verified - the check fails closed.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New subscription card</DialogTitle>
            <DialogDescription>
              {cards.length >= 3 && !unlocked
                ? "You have used your 3 standard cards - unlock the 4th first."
                : "Shown on your payment form for members to choose."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={createCard} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                required
                value={newCard.title}
                onChange={(e) => setNewCard({ ...newCard, title: e.target.value })}
                placeholder="Monthly membership"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="desc">Description (optional)</Label>
              <Textarea
                id="desc"
                rows={2}
                value={newCard.description}
                onChange={(e) => setNewCard({ ...newCard, description: e.target.value })}
                placeholder="Full access to all classes"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={newCard.amount}
                  onChange={(e) => setNewCard({ ...newCard, amount: e.target.value })}
                  placeholder="29.99"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Input
                  id="currency"
                  required
                  maxLength={3}
                  value={newCard.currency}
                  onChange={(e) => setNewCard({ ...newCard, currency: e.target.value.toUpperCase() })}
                  placeholder="USD"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={cards.length >= 3 && !unlocked}>
                Create card
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editCard} onOpenChange={(open) => !open && setEditCard(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit card</DialogTitle>
            <DialogDescription>Changes appear on the payment form immediately.</DialogDescription>
          </DialogHeader>
          {editCard && (
            <form onSubmit={saveEdit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="etitle">Title</Label>
                <Input
                  id="etitle"
                  required
                  value={editCard.title}
                  onChange={(e) => setEditCard({ ...editCard, title: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edesc">Description</Label>
                <Textarea
                  id="edesc"
                  rows={2}
                  value={editCard.description ?? ""}
                  onChange={(e) => setEditCard({ ...editCard, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="eamount">Amount</Label>
                  <Input
                    id="eamount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={editCard.amount}
                    onChange={(e) => setEditCard({ ...editCard, amount: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ecurrency">Currency</Label>
                  <Input
                    id="ecurrency"
                    maxLength={3}
                    required
                    value={editCard.currency}
                    onChange={(e) => setEditCard({ ...editCard, currency: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditCard(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save changes</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Unlock 4th card dialog (simulated platform payment) */}
      <Dialog open={unlockOpen} onOpenChange={setUnlockOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unlock the 4th subscription card</DialogTitle>
            <DialogDescription>
              Cards 1-3 are included as standard. Unlock a 4th card for an additional fixed amount,
              set by the platform owner.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted-foreground">One-time payment</span>
              <span className="text-2xl font-bold">$49.00</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Simulated checkout for V1 - production charges through the platform's payment
              processor, and the unlock only applies after payment is verified.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUnlockOpen(false)}>
              Cancel
            </Button>
            <Button onClick={unlockFourth} disabled={unlocking}>
              {unlocking ? "Processing..." : "Pay and unlock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
