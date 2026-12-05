import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { getWhatsAppProviderFor } from "@/lib/providers/whatsapp"
import { audit } from "@/lib/audit"

/** Send a test WhatsApp message through the tenant's active provider (Meta or simulation). */
export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json().catch(() => ({}))
  const to = String(body.to ?? "").trim()
  if (to.replace(/\D/g, "").length < 7) return badRequest("Enter the destination WhatsApp number with country code")

  const provider = await getWhatsAppProviderFor(ownerId)
  const result = await provider.sendMessage(
    to,
    "Test message from your WhatsApp automation platform. If you can read this, your WhatsApp channel is connected and working."
  )
  const cfg = await db.whatsAppConfig.findUnique({ where: { ownerId } })
  await audit({
    ownerId,
    action: "whatsapp.test_message",
    target: cfg?.id ?? result.provider,
    meta: { to, ok: result.ok, provider: result.provider, detail: result.detail },
  })
  return json({ ok: result.ok, provider: result.provider, simulated: result.simulated, detail: result.detail })
})

export const dynamic = "force-dynamic"
