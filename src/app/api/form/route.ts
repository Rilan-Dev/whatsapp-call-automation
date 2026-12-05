import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { encryptSecret } from "@/lib/crypto"
import { withOwner, json, badRequest } from "@/lib/api"
import { getPaymentProvider } from "@/lib/providers/payment"
import { audit } from "@/lib/audit"

/**
 * FR-1: the owner pastes his payment provider API key; the
 * platform verifies it, auto-creates the payment form and
 * returns the shareable link. Stripe secret keys (sk_test_ /
 * sk_live_) enable real Stripe Checkout; any other 16+ char
 * key runs on the simulation provider.
 */
export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const apiKey = String(body.apiKey ?? "").trim()
  if (!apiKey) return badRequest("API key is required")

  const provider = getPaymentProvider(apiKey)
  const verification = await provider.verifyApiKey(apiKey)
  if (!verification.ok) return badRequest(verification.detail)

  const slug = `pay-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`
  const apiKeyEnc = encryptSecret(apiKey)
  const apiKeyHint = apiKey.slice(-4)

  const existing = await db.paymentForm.findUnique({ where: { ownerId } })
  let form
  if (existing) {
    form = await db.paymentForm.update({
      where: { id: existing.id },
      data: { provider: provider.name, apiKeyEnc, apiKeyHint, published: true },
    })
  } else {
    form = await db.paymentForm.create({
      data: { ownerId, slug, provider: provider.name, apiKeyEnc, apiKeyHint, published: true },
    })
  }

  await audit({ ownerId, action: "form.api_key_saved", target: form.id, meta: { provider: provider.name } })

  return json({
    ok: true,
    form: { id: form.id, slug: form.slug, provider: form.provider, apiKeyHint: form.apiKeyHint, published: form.published },
    detail: verification.detail,
    stripe: provider.name === "stripe",
  })
})

/** Current form status (no secrets). */
export const GET = withOwner(async (ownerId) => {
  const form = await db.paymentForm.findUnique({ where: { ownerId } })
  return json({ form: form ? { id: form.id, slug: form.slug, provider: form.provider, apiKeyHint: form.apiKeyHint, published: form.published } : null })
})
