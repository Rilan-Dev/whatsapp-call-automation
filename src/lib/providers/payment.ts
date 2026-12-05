import type { PaymentProvider } from "./types"

// ============================================================
// Payment providers - pluggable behind one interface (BRD open
// item 2). The owner pastes an API key (FR-1.1); the platform
// verifies it and auto-creates the payment form + shareable
// link (FR-1.2 / FR-1.3).
//
// Two plugins ship today:
// - StripePaymentProvider: a REAL provider. The owner pastes a
//   Stripe secret key (sk_test_... or sk_live_...); it is
//   verified against the live Stripe API, and every member
//   checkout becomes a real Stripe Checkout session (hosted
//   card page, real charges in live mode).
// - SimulationPaymentProvider: fallback for demos - any 16+
//   char key is accepted and checkout succeeds without money.
// ============================================================

const STRIPE_API = "https://api.stripe.com"

/** Stripe secret / restricted keys: sk_test_..., sk_live_..., rk_test_..., rk_live_... */
export function isStripeKey(key: string): boolean {
  return /^(sk|rk)_(test|live)_[A-Za-z0-9][A-Za-z0-9_-]{15,}$/.test(key.trim())
}

class StripePaymentProvider implements PaymentProvider {
  readonly name = "stripe"

  async verifyApiKey(apiKey: string): Promise<{ ok: boolean; detail: string }> {
    const key = apiKey.trim()
    if (!isStripeKey(key)) {
      return {
        ok: false,
        detail:
          "That does not look like a Stripe secret key. It starts with sk_test_ or sk_live_ - find it in your Stripe Dashboard under Developers -> API keys (Secret key).",
      }
    }
    try {
      const res = await fetch(`${STRIPE_API}/v1/balance`, {
        headers: { Authorization: `Bearer ${key}` },
      })
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string }
        balance?: { amount: number; currency: string }[]
      }
      if (!res.ok) {
        return { ok: false, detail: `Stripe rejected this key: ${data.error?.message ?? res.statusText}` }
      }
      const mode = key.includes("_test_") ? "TEST mode (safe - no real charges)" : "LIVE mode (real money)"
      const bal = data.balance?.[0]
      return {
        ok: true,
        detail: `Stripe key verified (${mode}${bal ? `, balance ${bal.amount} ${bal.currency.toUpperCase()}` : ""}). Member payments now run through Stripe Checkout.`,
      }
    } catch (err) {
      return { ok: false, detail: `Could not reach Stripe: ${String(err)}` }
    }
  }
}

class SimulationPaymentProvider implements PaymentProvider {
  readonly name = "payment-simulation"

  async verifyApiKey(apiKey: string): Promise<{ ok: boolean; detail: string }> {
    const key = apiKey.trim()
    if (key.length < 16) {
      return { ok: false, detail: "API key too short - expected at least 16 characters" }
    }
    if (/\s/.test(key)) {
      return { ok: false, detail: "API key must not contain spaces" }
    }
    return {
      ok: true,
      detail: `API key verified with simulated payment provider (ends with ...${key.slice(-4)}). Checkout is simulated - paste a Stripe sk_test_/sk_live_ key for real card payments.`,
    }
  }
}

/** Resolve the payment provider from the pasted key shape (Stripe keys -> Stripe, anything else -> simulation). */
export function getPaymentProvider(apiKey?: string): PaymentProvider {
  if (apiKey && isStripeKey(apiKey)) return new StripePaymentProvider()
  return new SimulationPaymentProvider()
}

/** The provider a saved form runs on, from its stored provider name. */
export function providerByName(name: string | null | undefined): PaymentProvider {
  if (name === "stripe") return new StripePaymentProvider()
  return new SimulationPaymentProvider()
}

// ------------------------------------------------------------
// Stripe Checkout (real payments)
// ------------------------------------------------------------

/** Stripe currencies without a minor unit (amount is already in the smallest unit). */
const STRIPE_ZERO_DECIMAL = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA",
  "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
])

/** Convert a decimal amount to Stripe's smallest-unit integer. */
export function stripeUnitAmount(amount: number, currency: string): number {
  const cur = currency.trim().toUpperCase()
  return STRIPE_ZERO_DECIMAL.has(cur) ? Math.round(amount) : Math.round(amount * 100)
}

/**
 * Create a real Stripe Checkout Session for a pending payment.
 * The member is redirected to session.url (Stripe's hosted page);
 * after paying, Stripe sends them back to successUrl with
 * ?session_id={CHECKOUT_SESSION_ID}, which the platform verifies
 * server-side before marking the payment SUCCEEDED.
 */
export async function createStripeCheckoutSession(opts: {
  apiKey: string
  paymentRef: string
  amount: number
  currency: string
  cardTitle: string
  businessName: string
  memberEmail: string
  successUrl: string // must contain {CHECKOUT_SESSION_ID}
  cancelUrl: string
}): Promise<{ ok: boolean; redirectUrl?: string; detail: string }> {
  const body = new URLSearchParams()
  body.set("mode", "payment")
  body.set("success_url", opts.successUrl)
  body.set("cancel_url", opts.cancelUrl)
  body.set("client_reference_id", opts.paymentRef)
  if (opts.memberEmail) body.set("customer_email", opts.memberEmail)
  body.set("metadata[paymentRef]", opts.paymentRef)
  body.set("line_items[0][quantity]", "1")
  body.set("line_items[0][price_data][currency]", opts.currency.trim().toLowerCase())
  body.set("line_items[0][price_data][unit_amount]", String(stripeUnitAmount(opts.amount, opts.currency)))
  body.set(
    "line_items[0][price_data][product_data][name]",
    `${opts.businessName} - ${opts.cardTitle} subscription`
  )
  body.set("line_items[0][price_data][product_data][description]", `Subscription payment ref ${opts.paymentRef}`)

  try {
    const res = await fetch(`${STRIPE_API}/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    })
    const data = (await res.json().catch(() => ({}))) as {
      id?: string
      url?: string
      error?: { message?: string }
    }
    if (!res.ok || !data.url) {
      return { ok: false, detail: `Stripe checkout error: ${data.error?.message ?? res.statusText}` }
    }
    return { ok: true, redirectUrl: data.url, detail: `Stripe Checkout session ${data.id} created` }
  } catch (err) {
    return { ok: false, detail: `Stripe request failed: ${String(err)}` }
  }
}

/** Verify a completed Stripe Checkout Session server-side (read-only). */
export async function retrieveStripeSession(
  apiKey: string,
  sessionId: string
): Promise<{
  ok: boolean
  paid: boolean
  amountTotal?: number
  currency?: string
  paymentRef?: string
  detail: string
}> {
  try {
    const res = await fetch(`${STRIPE_API}/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
    const data = (await res.json().catch(() => ({}))) as {
      id?: string
      payment_status?: string
      amount_total?: number
      currency?: string
      client_reference_id?: string
      error?: { message?: string }
    }
    if (!res.ok) {
      return { ok: false, paid: false, detail: `Stripe session lookup failed: ${data.error?.message ?? res.statusText}` }
    }
    return {
      ok: true,
      paid: data.payment_status === "paid",
      amountTotal: data.amount_total,
      currency: data.currency,
      paymentRef: data.client_reference_id,
      detail: `Stripe session ${data.id}: payment_status=${data.payment_status}`,
    }
  } catch (err) {
    return { ok: false, paid: false, detail: `Stripe request failed: ${String(err)}` }
  }
}
