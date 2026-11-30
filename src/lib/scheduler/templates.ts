// ============================================================
// Message templates for payment category automation (FR-4)
// and schedule broadcasts (FR-3). Owners can override the
// pending template with a custom message; {{placeholders}}
// are filled with the member's details.
// ============================================================

export interface TemplateContext {
  name: string
  amount?: number
  currency?: string
  link?: string
  business: string
}

export function renderTemplate(template: string, ctx: TemplateContext): string {
  const amount =
    ctx.amount !== undefined
      ? ctx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : null
  return template
    .replace(/\{\{\s*name\s*\}\}/g, ctx.name)
    .replace(/\{\{\s*business\s*\}\}/g, ctx.business)
    .replace(/\{\{\s*amount\s*\}\}/g, amount ?? "")
    .replace(/\{\{\s*currency\s*\}\}/g, ctx.currency ?? "")
    .replace(/\{\{\s*link\s*\}\}/g, ctx.link ?? "")
}

export const DEFAULT_TEMPLATES = {
  // FR-4.1: reminder with a link to pay, or the owner's custom message
  PENDING:
    "Hi {{name}}! Your {{amount}} {{currency}} subscription payment at {{business}} is still pending. Please complete your payment here: {{link}}",
  // FR-4.2: confirmation message
  CONFIRMED:
    "Thank you {{name}}! Your {{amount}} {{currency}} payment at {{business}} is confirmed. Welcome aboard!",
  // FR-4.3: cancellation confirmation message...
  CANCELLED:
    "Hi {{name}}, your membership at {{business}} has been cancelled as requested. This is your cancellation confirmation.",
  // ...followed by the appreciation / thank-you message
  APPRECIATION:
    "Thank you for being part of {{business}} until now, {{name}}. We truly appreciate your support and hope to see you again soon!",
  // Default broadcast template for FR-3 date/time schedules
  BROADCAST: "Hello {{name}}, this is {{business}} with an update for you.",
} as const

export const TEMPLATE_PLACEHOLDERS = [
  { token: "{{name}}", description: "Member's name" },
  { token: "{{business}}", description: "Your business name" },
  { token: "{{amount}}", description: "Subscription amount" },
  { token: "{{currency}}", description: "Currency (e.g. USD)" },
  { token: "{{link}}", description: "Payment link" },
]
