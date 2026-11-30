import type { WhatsAppProvider, SendResult } from "./types"

// ============================================================
// WhatsApp provider - simulation plugin.
// Production plugin: Meta WhatsApp Cloud API (or a BSP) -
// implement sendMessage() with the real HTTP call and register
// it in getWhatsAppProvider(). BRD open item 3.
// ============================================================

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

export function getWhatsAppProvider(): WhatsAppProvider {
  // Switch on env (e.g. WHATSAPP_PROVIDER=cloud-api) when a real plugin is added.
  return new SimulationWhatsAppProvider()
}
