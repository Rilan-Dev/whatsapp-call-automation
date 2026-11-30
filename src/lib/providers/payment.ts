import type { PaymentProvider } from "./types"

// ============================================================
// Payment provider - simulation plugin.
// The owner pastes an API key (FR-1.1); the platform verifies
// it and auto-creates the payment form + shareable link
// (FR-1.2 / FR-1.3). Production plugins: Stripe, PayPal,
// Razorpay... behind the same interface (BRD open item 2).
// ============================================================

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
      detail: `API key verified with simulated payment provider (ends with ...${key.slice(-4)})`,
    }
  }
}

export function getPaymentProvider(): PaymentProvider {
  return new SimulationPaymentProvider()
}
