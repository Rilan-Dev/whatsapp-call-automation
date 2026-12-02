import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { verifyCloudApiCredentials, getCloudApiConfig } from "@/lib/providers/whatsapp"
import { audit } from "@/lib/audit"

/** Re-verify the saved Meta credentials (read-only call against the Cloud API). */
export const POST = withOwner(async (ownerId) => {
  const cfg = await db.whatsAppConfig.findUnique({ where: { ownerId } })
  if (!cfg) return badRequest("No WhatsApp configuration saved yet")

  const cloud = getCloudApiConfig(cfg)
  if (!cloud) return badRequest("Stored access token could not be decrypted - save the configuration again")

  const verify = await verifyCloudApiCredentials(cloud)
  await db.whatsAppConfig.update({
    where: { ownerId },
    data: {
      displayNumber: verify.displayNumber ?? null,
      verifiedName: verify.verifiedName ?? null,
      qualityRating: verify.qualityRating ?? null,
      verifiedAt: verify.ok ? new Date() : null,
    },
  })

  await audit({
    ownerId,
    actor: `owner:${ownerId}`,
    action: "whatsapp.verified",
    target: ownerId,
    meta: { ok: verify.ok, detail: verify.detail },
  })

  return json({ ok: true, verified: verify.ok, detail: verify.detail, displayNumber: verify.displayNumber ?? null, verifiedName: verify.verifiedName ?? null, qualityRating: verify.qualityRating ?? null })
})
