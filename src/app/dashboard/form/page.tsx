"use client"

import { useEffect, useState } from "react"
import { KeyRound, Link2, ShieldCheck, ArrowRight } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { PageHeader } from "@/components/dashboard/page-header"
import { Skeleton } from "@/components/ui/skeleton"

interface FormInfo {
  slug: string
  provider: string
  apiKeyHint: string
  published: boolean
}

export default function PaymentFormPage() {
  const { toast } = useToast()
  const [form, setForm] = useState<FormInfo | null>(null)
  const [apiKey, setApiKey] = useState("")
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetch("/api/form")
      .then((r) => r.json())
      .then((d) => setForm(d.form ?? null))
      .finally(() => setInitialLoading(false))
  }, [])

  async function saveKey(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch("/api/form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast({ title: "Could not save API key", description: data.error, variant: "destructive" })
        return
      }
      setForm(data.form)
      setApiKey("")
      toast({
        title: data.stripe ? "Payment form is live on Stripe" : "Payment form is live",
        description: data.detail ?? "Your shareable link has been created automatically.",
      })
    } finally {
      setLoading(false)
    }
  }

  const formUrl = form ? `${typeof window !== "undefined" ? window.location.origin : ""}/f/${form.slug}` : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Form"
        description="Paste your payment provider API key once — the platform creates the payment form and gives you a shareable link."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden /> Payment provider API key
            </CardTitle>
            <CardDescription>
              The key is verified, then encrypted and stored. You never need to build a payment form
              yourself.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {form && (
              <Alert className="mb-4">
                <ShieldCheck className="h-4 w-4" aria-hidden />
                <AlertTitle>Form active</AlertTitle>
                <AlertDescription>
                  {form.provider === "stripe" ? (
                    <>
                      <span className="font-semibold text-emerald-700">Stripe (real card payments)</span> - key ending
                      in •••• {form.apiKeyHint}. Members pay on Stripe&apos;s secure hosted page. Saving a new key replaces
                      it and keeps the same link.
                    </>
                  ) : (
                    <>
                      Provider: <span className="font-semibold">simulation</span> - key ending in •••• {form.apiKeyHint}.
                      Checkout is simulated (no real money). Save a Stripe key below to switch to real payments.
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}
            <form onSubmit={saveKey} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="apiKey">API key</Label>
                <Input
                  id="apiKey"
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk_live_... or sk_test_... (Stripe secret key)"
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  For <span className="font-medium text-foreground">real payments</span>: paste your{" "}
                  <span className="font-medium text-foreground">Stripe secret key</span> -{" "}
                  <code className="rounded bg-muted px-1">sk_live_...</code> for real money or{" "}
                  <code className="rounded bg-muted px-1">sk_test_...</code> for safe production testing
                  (Stripe Dashboard → Developers → API keys). Any other 16+ character key runs the form on the
                  simulation provider (no real charges).
                </p>
              </div>
              <Button type="submit" disabled={loading || apiKey.trim().length === 0}>
                {loading ? "Verifying and creating..." : form ? "Replace API key" : "Create payment form"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-primary" aria-hidden /> Your shareable link
            </CardTitle>
            <CardDescription>
              Anyone who clicks this link is redirected to your payment form, where members choose a
              subscription card and pay.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {initialLoading ? (
              <div className="space-y-3">
                <Skeleton className="skeleton-shimmer h-10 w-full" />
                <Skeleton className="skeleton-shimmer h-9 w-56" />
              </div>
            ) : form && formUrl ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <code className="flex-1 truncate rounded-md border bg-muted/60 px-3 py-2 text-sm" title={formUrl}>
                    {formUrl}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(formUrl)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1500)
                    }}
                  >
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
                <a href={formUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline">
                    Open the form as a member <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
                  </Button>
                </a>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
                  <Link2 className="h-5 w-5 text-muted-foreground" aria-hidden />
                </span>
                <p className="mt-3 text-sm font-medium">No link yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Save your API key on the left — the link is generated automatically.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
