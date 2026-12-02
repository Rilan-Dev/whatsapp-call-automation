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

  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  const provider = await getWhatsAppProviderFor(ownerId)
  const result = await provider.sendMessage(
    to,
    `Hello from CallFlow! This is a test message from ${owner?.businessName ?? "your business"}. Your WhatsApp connection is working.`
  )

  await audit({
    ownerId,
    actor: `owner:${ownerId}`,
    action: "whatsapp.test_sent",
    target: ownerId,
    meta: { to, ok: result.ok, provider: result.provider },
  })

  return json({
    ok: result.ok,
    provider: result.provider,
    simulated: result.simulated,
    detail: result.detail,
  })
})
