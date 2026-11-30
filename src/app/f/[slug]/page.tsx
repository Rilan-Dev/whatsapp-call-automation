"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { PhoneCall, ShieldCheck, ArrowRight, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import Link from "next/link"

interface FormData {
  form: {
    slug: string
    provider: string
    businessName: string
    ownerName: string
    cards: { id: string; title: string; description: string | null; amount: number; currency: string }[]
  }
}

export default function PublicFormPage() {
  const params = useParams<{ slug: string }>()
  const [data, setData] = useState<FormData["form"] | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [fields, setFields] = useState({ name: "", email: "", phone: "" })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch(`/api/public/${params.slug}`)
      .then(async (r) => {
        if (!r.ok) {
          setNotFound(true)
          return null
        }
        return (await r.json()).form
      })
      .then((f) => {
        setData(f)
        if (f?.cards?.length === 1) setSelected(f.cards[0].id)
      })
  }, [params.slug])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!selected) {
      setError("Please choose a subscription card")
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/public/${params.slug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, cardId: selected }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Something went wrong")
        return
      }
      window.location.href = data.checkoutUrl
    } catch {
      setError("Network error - please try again")
    } finally {
      setSubmitting(false)
    }
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col bg-muted/30">
        <main className="flex-1 flex items-center justify-center px-4">
          <Card className="w-full max-w-md text-center">
            <CardHeader>
              <CardTitle>Payment form not found</CardTitle>
              <CardDescription>
                This link does not point to a valid payment form. Please check the link you received.
              </CardDescription>
            </CardHeader>
          </Card>
        </main>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto max-w-3xl px-4 h-14 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <PhoneCall className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="font-semibold text-sm">{data.businessName}</span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-center">Choose your subscription</h1>
        <p className="text-center text-muted-foreground mt-2">
          Join {data.businessName} - pick a plan, enter your details and pay securely.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
          {/* FR-2.2: cards shown on the form, member chooses one */}
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Subscription cards">
            {data.cards.map((card) => (
              <button
                key={card.id}
                type="button"
                role="radio"
                aria-checked={selected === card.id}
                onClick={() => setSelected(card.id)}
                className={cn(
                  "rounded-xl border-2 p-4 text-left transition-all",
                  selected === card.id
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-muted-foreground/30"
                )}
              >
                <p className="font-semibold">{card.title}</p>
                {card.description && <p className="text-xs text-muted-foreground mt-1">{card.description}</p>}
                <p className="mt-3 text-xl font-bold">
                  {card.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  <span className="text-sm font-normal text-muted-foreground"> {card.currency}</span>
                </p>
              </button>
            ))}
          </div>

          {data.cards.length === 0 && (
            <p className="text-center text-sm text-muted-foreground">
              No subscription cards are available right now. Please check back soon.
            </p>
          )}

          {/* FR-1.4: platform receives member data through the payment flow */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your details</CardTitle>
              <CardDescription>
                We use these to set up your membership and keep you updated on WhatsApp.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="mname">Full name</Label>
                <Input
                  id="mname"
                  required
                  value={fields.name}
                  onChange={(e) => setFields({ ...fields, name: e.target.value })}
                  placeholder="Your name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="memail">Email</Label>
                <Input
                  id="memail"
                  type="email"
                  required
                  value={fields.email}
                  onChange={(e) => setFields({ ...fields, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mphone">WhatsApp number</Label>
                <Input
                  id="mphone"
                  type="tel"
                  required
                  value={fields.phone}
                  onChange={(e) => setFields({ ...fields, phone: e.target.value })}
                  placeholder="+971 50 123 4567"
                />
              </div>
            </CardContent>
          </Card>

          {error && (
            <p className="text-sm text-destructive text-center" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col items-center gap-3">
            <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting || data.cards.length === 0}>
              {submitting ? "Continuing..." : "Continue to payment"}
              {!submitting && <ArrowRight className="ml-2 h-4 w-4" aria-hidden />}
            </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Secure checkout - your details are stored securely by {data.businessName}
            </p>
          </div>
        </form>
      </main>

      <footer className="mt-auto border-t bg-background">
        <div className="mx-auto max-w-3xl px-4 py-4 text-center text-xs text-muted-foreground">
          Powered by CallFlow -{" "}
          <Link href="/" className="underline-offset-2 hover:underline">
            WhatsApp &amp; phone call automation
          </Link>
        </div>
      </footer>
    </div>
  )
}
