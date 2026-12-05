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
    templateName: cfg.templateName,
    verifiedAt: cfg.verifiedAt,
  })
})

/** Save Meta credentials; verifies them against the live Cloud API on save. */
export const PUT = withOwner(async (ownerId, req: NextRequest) => {
  const body = await req.json()
  const phoneNumberId = String(body.phoneNumberId ?? "").trim()
  const wabaId = String(body.wabaId ?? "").trim()
  const accessToken = String(body.accessToken ?? "").trim()
  const templateName = String(body.templateName ?? "").trim()

  if (!/^\d{5,}$/.test(phoneNumberId)) return badRequest("Phone number ID must be the numeric Meta phone number ID")
  if (!/^\d{5,}$/.test(wabaId))
    return badRequest("WABA ID must be the numeric WhatsApp Business Account ID shown in API Setup (not an email or name)")
  if (accessToken.length < 20) return badRequest("Access token looks too short - paste the full Meta access token")
  if (templateName && !/^[a-z0-9_]{1,60}$/i.test(templateName))
    return badRequest("Template name may only contain letters, numbers and underscores (e.g. payment_reminder)")

  const verify = await verifyCloudApiCredentials({ phoneNumberId, accessToken })

  // Fail closed: an unverified pair (bad token, or a WABA ID pasted as
  // the Phone number ID) must not be saved - it used to look "connected"
  // while every send failed.
  if (!verify.ok) return badRequest(verify.detail)

  const data = {
    ownerId,
    phoneNumberId,
    wabaId,
    accessTokenEnc: encryptSecret(accessToken),
    accessTokenHint: accessToken.slice(-4),
    displayNumber: verify.displayNumber ?? null,
    verifiedName: verify.verifiedName ?? null,
    qualityRating: verify.qualityRating ?? null,
    templateName: templateName || null,
    verifiedAt: new Date(),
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
    templateName: templateName || null,
  })
})

/** Update only the fallback template name (no token re-entry needed). */
export const PATCH = withOwner(async (ownerId, req: NextRequest) => {
  const cfg = await db.whatsAppConfig.findUnique({ where: { ownerId } })
  if (!cfg) return badRequest("No WhatsApp configuration saved yet")
  const body = await req.json().catch(() => ({}))
  const templateName = String(body.templateName ?? "").trim()
  if (templateName && !/^[a-z0-9_]{1,60}$/i.test(templateName))
    return badRequest("Template name may only contain letters, numbers and underscores (e.g. payment_reminder)")

  await db.whatsAppConfig.update({
    where: { ownerId },
    data: { templateName: templateName || null },
  })
  await audit({
    ownerId,
    actor: `owner:${ownerId}`,
    action: "whatsapp.template_updated",
    target: ownerId,
    meta: { templateName: templateName || null },
  })
  return json({ ok: true, templateName: templateName || null })
})

/** Disconnect - the tenant falls back to the simulated WhatsApp gateway. */
export const DELETE = withOwner(async (ownerId) => {
  await db.whatsAppConfig.deleteMany({ where: { ownerId } })
  await audit({ ownerId, actor: `owner:${ownerId}`, action: "whatsapp.config_removed", target: ownerId })
  return json({ ok: true })
})

export const dynamic = "force-dynamic"
