import { db } from "@/lib/db"
import { decryptSecret } from "@/lib/crypto"
import type { WhatsAppProvider, SendResult } from "./types"

// ============================================================
// WhatsApp provider (BRD open item 3).
// - CloudApiWhatsAppProvider: the tenant's own Meta WhatsApp
//   Cloud API credentials (BYOK, stored in WhatsAppConfig).
// - SimulationWhatsAppProvider: fallback so the full flow stays
//   testable before the tenant connects Meta.
// The factory getWhatsAppProviderFor(ownerId) picks the real
// plugin when the tenant has a saved configuration.
// ============================================================

const GRAPH_VERSION = "v21.0"

interface CloudApiConfig {
  phoneNumberId: string
  accessToken: string
}

/** Meta expects E.164 digits only (no "+", no spaces). */
function e164(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  return digits
}

class CloudApiWhatsAppProvider implements WhatsAppProvider {
  readonly name = "meta-whatsapp-cloud-api"
  private config: CloudApiConfig

  constructor(config: CloudApiConfig) {
    this.config = config
  }

  async sendMessage(toPhone: string, body: string): Promise<SendResult> {
    const to = e164(toPhone)
    if (to.length < 7) {
      return {
        ok: false,
        provider: this.name,
        detail: `Invalid destination number: ${toPhone}`,
        simulated: false,
      }
    }
    try {
      const res = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${this.config.phoneNumberId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.config.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to,
            type: "text",
            text: { body },
          }),
        }
      )
      const data = (await res.json().catch(() => ({}))) as {
        messages?: { id: string }[]
        error?: { message?: string; code?: number; type?: string }
      }
      if (!res.ok) {
        let detail = `Meta Cloud API error ${data.error?.code ?? res.status}: ${data.error?.message ?? res.statusText}`
        if (data.error?.code === 131047) {
          // Meta's customer messaging window: free-form text is only
          // allowed within 24h of the recipient's last inbound message.
          detail +=
            " - the recipient has not messaged this business number within the last 24 hours; outside that window Meta requires a pre-approved template message."
        }
        if (data.error?.code === 131037) {
          // The business number's display name needs Meta's approval
          // (common for newly registered numbers and Meta test numbers).
          detail +=
            " - the business phone number's display name needs Meta's approval: in Meta Business Manager, Business Settings -> Accounts -> WhatsApp Accounts -> your account -> Phone Numbers, check the Display Name status (a pending review usually clears within 24-48h; if rejected, edit and resubmit), and verify a payment method is added under Business Settings -> Billing."
        }
        return {
          ok: false,
          provider: this.name,
          detail,
          simulated: false,
        }
      }
      const id = data.messages?.[0]?.id ?? "unknown-id"
      return {
        ok: true,
        provider: this.name,
        detail: `WhatsApp message delivered via Meta Cloud API (phone ${this.config.phoneNumberId}, msg ${id})`,
        simulated: false,
      }
    } catch (err) {
      return {
        ok: false,
        provider: this.name,
        detail: `Meta Cloud API request failed: ${String(err)}`,
        simulated: false,
      }
    }
  }
}

class SimulationWhatsAppProvider implements WhatsAppProvider {
  readonly name = "whatsapp-simulation"

  async sendMessage(toPhone: string, body: string): Promise<SendResult> {
    // Simulated delivery: normalize the phone, log the payload shape.
    const to = toPhone.replace(/[^\d+]/g, "")
    if (to.replace(/\D/g, "").length < 7) {
      return {
        ok: false,
        provider: this.name,
        detail: `Invalid destination number: ${toPhone}`,
        simulated: true,
      }
    }
    return {
      ok: true,
      provider: this.name,
      detail: `WhatsApp message (${body.length} chars) delivered to ${to} via simulated gateway`,
      simulated: true,
    }
  }
}

export function getCloudApiConfig(
  cfg: { phoneNumberId: string; accessTokenEnc: string } | null | undefined
): CloudApiConfig | null {
  if (!cfg || !cfg.phoneNumberId) return null
  const accessToken = decryptSecret(cfg.accessTokenEnc)
  if (!accessToken) return null
  return { phoneNumberId: cfg.phoneNumberId.trim(), accessToken }
}

/** Resolve the tenant's WhatsApp provider: Meta Cloud API when configured, simulation otherwise. */
export async function getWhatsAppProviderFor(ownerId: string): Promise<WhatsAppProvider> {
  const cfg = await db.whatsAppConfig.findUnique({ where: { ownerId } })
  const cloud = getCloudApiConfig(cfg)
  if (cloud) return new CloudApiWhatsAppProvider(cloud)
  return new SimulationWhatsAppProvider()
}

/**
 * When the ID resolves to a WABA node (not a phone number), build a hint
 * listing the phone numbers on that WABA so the user can copy the right
 * Phone number ID. Returns null when nothing useful can be listed.
 */
async function phoneNumbersHint(cfg: CloudApiConfig): Promise<string | null> {
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${cfg.phoneNumberId}/phone_numbers`, {
      headers: { Authorization: `Bearer ${cfg.accessToken}` },
    })
    const data = (await res.json().catch(() => ({}))) as {
      data?: { id?: string; display_phone_number?: string }[]
    }
    const phones = (data.data ?? [])
      .filter((p) => p.id && p.display_phone_number)
      .slice(0, 3)
      .map((p) => `${p.display_phone_number} (Phone number ID ${p.id})`)
    if (!phones.length) return null
    return `Phone number(s) on this account: ${phones.join(", ")}. Paste that Phone number ID instead.`
  } catch {
    return null
  }
}

/**
 * Verify a Meta credential pair against the real Cloud API (read-only
 * calls). A 200 response alone is NOT enough: a WABA node also answers
 * with 200, which used to mark a WABA ID as "verified" while every send
 * failed with "Unsupported post request" (error 100). The node shape is
 * checked - a phone-number node carries display_phone_number /
 * verified_name, a WABA node does not.
 */
export async function verifyCloudApiCredentials(
  cfg: CloudApiConfig
): Promise<{ ok: boolean; detail: string; displayNumber?: string; verifiedName?: string; qualityRating?: string }> {
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${cfg.phoneNumberId}`, {
      headers: { Authorization: `Bearer ${cfg.accessToken}` },
    })
    const data = (await res.json().catch(() => ({}))) as {
      display_phone_number?: string
      verified_name?: string
      quality_rating?: string
      error?: { message?: string; code?: number }
    }
    if (!res.ok) {
      return { ok: false, detail: `Meta Cloud API error ${data.error?.code ?? res.status}: ${data.error?.message ?? res.statusText}` }
    }
    if (data.display_phone_number === undefined && data.verified_name === undefined) {
      // The ID points at a WABA (WhatsApp Business Account) node, not a
      // phone number - the user pasted the WABA ID into the wrong field.
      const hint = await phoneNumbersHint(cfg)
      return {
        ok: false,
        detail:
          `"${cfg.phoneNumberId}" is a WhatsApp Business Account (WABA) ID, not a Phone number ID.` +
          (hint
            ? ` ${hint}`
            : ' In Meta Business Manager, open WhatsApp, go to API Setup and copy the "Phone number ID" shown directly under your phone number.'),
      }
    }
    return {
      ok: true,
      detail: `Verified "${data.verified_name ?? "unknown"}" (${data.display_phone_number ?? "no number"}, quality: ${data.quality_rating ?? "unknown"})`,
      displayNumber: data.display_phone_number,
      verifiedName: data.verified_name,
      qualityRating: data.quality_rating,
    }
  } catch (err) {
    return { ok: false, detail: `Meta Cloud API request failed: ${String(err)}` }
  }
}

/** Legacy default (no tenant context) - simulation only. Prefer getWhatsAppProviderFor(). */
export function getWhatsAppProvider(): WhatsAppProvider {
  return new SimulationWhatsAppProvider()
}
