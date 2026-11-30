// ============================================================
// Provider abstraction layer (deepseek-harness "everything is
// a plugin" + opencode BYOK provider registry patterns).
//
// WhatsApp messaging, telephony/voice calls, payments and
// email are swappable plugins behind these interfaces. V1
// ships simulation providers so the full BRD flow is testable
// end to end; production providers (Meta WhatsApp Cloud API,
// Twilio, Stripe, SMTP...) implement the same interfaces
// without any core changes (BRD open items 2 and 3).
// ============================================================

export interface SendResult {
  ok: boolean
  provider: string
  detail: string
  simulated: boolean
}

export interface CallTimelineStep {
  step: string
  at: string // ISO timestamp
}

export interface CallResult extends SendResult {
  timeline: CallTimelineStep[]
}

// ---------------- WhatsApp channel ----------------

export interface WhatsAppProvider {
  readonly name: string
  sendMessage(toPhone: string, body: string): Promise<SendResult>
}

// ---------------- Telephony / voice call channel ----------------

export interface CallProvider {
  readonly name: string
  /** Places a call, plays the recording, then hangs up (FR-5). */
  placeCall(toPhone: string, recordingName: string, recordingPath: string | null): Promise<CallResult>
}

// ---------------- Payment provider ----------------

export interface PaymentProvider {
  readonly name: string
  /** Validates an API key pasted by the owner (FR-1.1). */
  verifyApiKey(apiKey: string): Promise<{ ok: boolean; detail: string }>
}

// ---------------- Email channel ----------------

export interface EmailProvider {
  readonly name: string
  sendEmail(to: string, subject: string, body: string): Promise<SendResult>
}
