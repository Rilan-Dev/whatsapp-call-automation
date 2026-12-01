"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { CheckCircle2, Loader2, CreditCard, Clock, PartyPopper } from "lucide-react"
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
  }
}

export default function CheckoutPage() {
  const params = useParams<{ slug: string; paymentId: string }>()
  const [data, setData] = useState<CheckoutData["payment"] | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [busy, setBusy] = useState<"pay" | "abandon" | null>(null)
  const [done, setDone] = useState<"PAID" | "ABANDONED" | null>(null)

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
      })
  }, [params.paymentId])

  async function pay() {
    setBusy("pay")
    try {
      const res = await fetch(`/api/public/checkout/${params.paymentId}/pay`, { method: "POST" })
      if (res.ok) setDone("PAID")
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

          {/* Simulated checkout - production uses the owner's payment provider */}
          <div className="space-y-3">
            <Button size="lg" className="w-full" onClick={pay} disabled={busy !== null}>
              {busy === "pay" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Processing...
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

          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground text-center">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            Simulated checkout for V1 - runs on the platform&apos;s simulation payment provider.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
