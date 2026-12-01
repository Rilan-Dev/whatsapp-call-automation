"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { PhoneCall, ShieldCheck, Check, ArrowRight, Loader2 } from "lucide-react"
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
      <div className="app-canvas flex min-h-screen flex-col">
        <main className="flex flex-1 items-center justify-center px-4">
          <Card className="w-full max-w-md text-center">
            <CardHeader>
              <span className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <PhoneCall className="h-5 w-5 text-muted-foreground" aria-hidden />
              </span>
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
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading payment form" />
      </div>
    )
  }

  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <PhoneCall className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="text-sm font-semibold">{data.businessName}</span>
        </div>
      </header>

      <main className="fade-rise mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        {/* Checkout steps */}
        <ol className="mb-8 flex items-center justify-center gap-2 text-xs font-medium sm:gap-3" aria-label="Checkout steps">
          {["Choose plan", "Your details", "Payment"].map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold",
                  i === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <span className={i === 0 ? "text-foreground" : "text-muted-foreground"}>{label}</span>
              {i < 2 && <span className="text-muted-foreground/50" aria-hidden>—</span>}
            </li>
          ))}
        </ol>

        <h1 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">Choose your subscription</h1>
        <p className="mt-2 text-center text-muted-foreground">
          Join {data.businessName} — pick a plan, enter your details and pay securely.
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
                  "relative rounded-xl border-2 p-4 text-left outline-none transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  selected === card.id
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-muted-foreground/30 hover:shadow-sm"
                )}
              >
                {selected === card.id && (
                  <span
                    className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    aria-hidden
                  >
                    <Check className="h-3 w-3" />
                  </span>
                )}
                <p className="font-semibold">{card.title}</p>
                {card.description && <p className="mt-1 text-xs text-muted-foreground">{card.description}</p>}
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
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Continuing…
                </>
              ) : (
                "Continue to payment"
              )}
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
