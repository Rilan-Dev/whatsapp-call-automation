import type { EmailProvider, SendResult } from "./types"

// ============================================================
// Email provider - simulation plugin (used for FR-6 monthly
// data delivery). Production plugin: SMTP / Resend / SES.
//
// Recording file storage helpers moved to @/lib/storage
// (writable /tmp directory on serverless hosts).
// ============================================================

class SimulationEmailProvider implements EmailProvider {
  readonly name = "email-simulation"

  async sendEmail(to: string, subject: string, body: string): Promise<SendResult> {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
      return { ok: false, provider: this.name, detail: `Invalid email: ${to}`, simulated: true }
    }
    return {
      ok: true,
      provider: this.name,
      detail: `Email "${subject}" (${body.length} chars) delivered to ${to} via simulated SMTP`,
      simulated: true,
    }
  }
}

export function getEmailProvider(): EmailProvider {
  return new SimulationEmailProvider()
}
