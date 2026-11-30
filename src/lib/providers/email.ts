import fs from "fs/promises"
import path from "path"
import type { EmailProvider, SendResult } from "./types"

// ============================================================
// Email provider - simulation plugin (used for FR-6 monthly
// data delivery). Production plugin: SMTP / Resend / SES.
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

// ============================================================
// Recording file storage helpers (FR-5.1).
// Files live under uploads/recordings (gitignored). In
// production these belong in object storage (S3/R2/...).
// ============================================================

export function recordingsDir(): string {
  return path.join(process.cwd(), "uploads", "recordings")
}

export async function ensureRecordingsDir(): Promise<string> {
  const dir = recordingsDir()
  await fs.mkdir(dir, { recursive: true })
  return dir
}
