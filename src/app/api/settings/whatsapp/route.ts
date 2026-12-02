import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { encryptSecret } from "@/lib/crypto"
import { verifyCloudApiCredentials, getCloudApiConfig } from "@/lib/providers/whatsapp"
import { audit } from "@/lib/audit"

/** Meta WhatsApp Cloud API configuration status (never returns secrets). */
export const GET = withOwner(async (ownerId) => {
  const cfg = await db.whatsAppConfig.findUnique({ where: { ownerId } })
  if (!cfg) return json({ configured: false })

  return json({
    configured: true,
    phoneNumberId: cfg.phoneNumberId,
    wabaId: cfg.wabaId,
    tokenHint: cfg.accessTokenHint,
    displayNumber: cfg.displayNumber,
    verifiedName: cfg.verifiedName,
    qualityRating: cfg.qualityRating,
    verifiedAt: cfg.verifiedAt,
  })
})

/** Save Meta credentials; verifies them against the live Cloud API on save. */
export const PUT = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const phoneNumberId = String(body.phoneNumberId ?? "").trim()
  const wabaId = String(body.wabaId ?? "").trim()
  const accessToken = String(body.accessToken ?? "").trim()

  if (!/^\d{5,}$/.test(phoneNumberId)) return badRequest("Phone number ID must be the numeric Meta phone number ID")
  if (!wabaId) return badRequest("WhatsApp Business Account ID (WABA ID) is required")
  if (accessToken.length < 20) return badRequest("Access token looks too short - paste the full Meta access token")

  const verify = await verifyCloudApiCredentials({ phoneNumberId, accessToken })

  const data = {
    ownerId,
    phoneNumberId,
    wabaId,
    accessTokenEnc: encryptSecret(accessToken),
    accessTokenHint: accessToken.slice(-4),
    displayNumber: verify.displayNumber ?? null,
    verifiedName: verify.verifiedName ?? null,
    qualityRating: verify.qualityRating ?? null,
    verifiedAt: verify.ok ? new Date() : null,
  }

  await db.whatsAppConfig.upsert({ where: { ownerId }, create: data, update: data })

  await audit({
    ownerId,
    actor: `owner:${ownerId}`,
    action: "whatsapp.config_saved",
    target: ownerId,
    meta: { phoneNumberId, verified: verify.ok, detail: verify.detail },
  })

  return json({
    ok: true,
    verified: verify.ok,
    detail: verify.detail,
    displayNumber: verify.displayNumber ?? null,
    verifiedName: verify.verifiedName ?? null,
    qualityRating: verify.qualityRating ?? null,
  })
})

/** Disconnect - the tenant falls back to the simulated WhatsApp gateway. */
export const DELETE = withOwner(async (ownerId) => {
  await db.whatsAppConfig.deleteMany({ where: { ownerId } })
  await audit({ ownerId, actor: `owner:${ownerId}`, action: "whatsapp.config_removed", target: ownerId })
  return json({ ok: true })
})

export const dynamic = "force-dynamic"
