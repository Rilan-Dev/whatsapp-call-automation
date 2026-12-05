"use client"

import { Suspense, useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { CheckCircle2, Loader2, CreditCard, Clock, PartyPopper, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface CheckoutData {
  payment: {
    ref: string
    amount: number
    currency: string
    status: string
    cardTitle: string | null
    memberName: string
    businessName: string
    provider: string
  }
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="app-canvas flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  )
}

function CheckoutContent() {
  const params = useParams<{ slug: string; paymentId: string }>()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get("session_id")
  const [data, setData] = useState<CheckoutData["payment"] | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState<"pay" | "abandon" | "confirm" | null>(null)
  const [done, setDone] = useState<"PAID" | "ABANDONED" | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Stripe redirect-back: verify the session server-side and
  // confirm the payment if Stripe really got paid.
  async function confirmStripeSession(id: string, currentStatus: string) {
    setBusy("confirm")
    try {
      const res = await fetch(`/api/public/checkout/${params.paymentId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: id }),
      })
      const d = await res.json()
      if (res.ok && d.ok) {
        setDone("PAID")
      } else if (currentStatus === "SUCCEEDED") {
        setDone("PAID")
      } else {
        setError(d.error ?? "We could not confirm this payment with Stripe yet. If you were charged, refresh this page in a moment.")
      }
    } catch {
      setError("We could not confirm this payment with Stripe yet. If you were charged, refresh this page in a moment.")
    } finally {
      setBusy(null)
    }
  }

  useEffect(() => {
    fetch(`/api/public/checkout/${params.paymentId}`)
      .then(async (r) => {
        if (!r.ok) {
          setNotFound(true)
          return null
        }
        return (await r.json()).payment
      })
      .then((p) => {
        setData(p)
        if (p?.status === "SUCCEEDED") setDone("PAID")
        else if (p && sessionId) confirmStripeSession(sessionId, p.status)
      })
      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.paymentId, sessionId])

  async function pay() {
    setBusy("pay")
    setError(null)
    try {
      const res = await fetch(`/api/public/checkout/${params.paymentId}/pay`, { method: "POST" })
      const d = await res.json()
      if (!res.ok) {
        setError(d.error ?? "Payment could not be started. Please try again.")
        return
      }
      // Real provider: Stripe hosts the card page and redirects back
      if (d.redirectUrl) {
        window.location.href = d.redirectUrl
        return
      }
      if (res.ok) setDone("PAID")
    } catch {
      setError("Payment could not be started. Please try again.")
    } finally {
      setBusy(null)
    }
  }

  async function abandon() {
    setBusy("abandon")
    try {
      await fetch(`/api/public/checkout/${params.paymentId}/abandon`, { method: "POST" })
      setDone("ABANDONED")
    } finally {
      setBusy(null)
    }
  }

  if (notFound) {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Payment not found</CardTitle>
            <CardDescription>This payment link is invalid or has expired.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
      </div>
    )
  }

  if (busy === "confirm") {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 px-6">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" aria-hidden />
            <h1 className="text-xl font-bold mt-4">Confirming your payment...</h1>
            <p className="text-muted-foreground mt-2 text-sm">Checking the result with Stripe, one moment.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (done === "PAID") {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 px-6">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
              <PartyPopper className="h-6 w-6 text-emerald-600" aria-hidden />
            </span>
            <h1 className="text-2xl font-bold">Payment confirmed</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Thank you {data.memberName}! Your {data.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}{" "}
              {data.currency} payment to {data.businessName} is confirmed. A confirmation message is
              on its way to your WhatsApp.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (done === "ABANDONED") {
    return (
      <div className="app-canvas flex min-h-screen items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-10 pb-8 px-6">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Clock className="h-6 w-6 text-muted-foreground" aria-hidden />
            </span>
            <h1 className="text-2xl font-bold">No problem - pay later</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Your subscription is saved as pending. {data.businessName} will send you a WhatsApp
              reminder with a payment link so you can complete your payment anytime.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="app-canvas flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="card-elevated fade-rise w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Complete your payment</CardTitle>
          <CardDescription>
            {data.cardTitle ? `${data.cardTitle} - ` : ""}for {data.businessName}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-xl border bg-muted/50 p-4 text-center">
            <p className="text-sm text-muted-foreground">Amount due</p>
            <p className="text-3xl font-bold mt-1">
              {data.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}{" "}
              <span className="text-base font-normal text-muted-foreground">{data.currency}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">Reference {data.ref}</p>
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-3">
            <Button size="lg" className="w-full" onClick={pay} disabled={busy !== null}>
              {busy === "pay" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Redirecting to secure payment...
                </>
              ) : (
                <>
                  <CreditCard className="mr-2 h-4 w-4" aria-hidden /> Pay now
                </>
              )}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full"
              onClick={abandon}
              disabled={busy !== null}
            >
              <Clock className="mr-2 h-4 w-4" aria-hidden /> I&apos;ll pay later
            </Button>
          </div>

          {data.provider === "stripe" ? (
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground text-center">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              Secure card payment powered by Stripe. Card details are entered on Stripe&apos;s page and never touch this
              platform.
            </p>
          ) : (
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground text-center">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              Simulated checkout - the business owner has not connected a real payment provider yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
