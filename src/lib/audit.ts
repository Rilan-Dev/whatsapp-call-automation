import { db } from "@/lib/db"

/** Record a privileged action (Doable/Clara audit-log pattern). */
export async function audit(opts: {
  ownerId?: string | null
  actor?: string | null // "owner:<id>" | "admin:<id>"
  action: string
  target?: string | null
  meta?: Record<string, unknown> | null
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        ownerId: opts.ownerId ?? null,
        actor: opts.actor ?? null,
        action: opts.action,
        target: opts.target ?? null,
        meta: opts.meta ? JSON.stringify(opts.meta) : null,
      },
    })
  } catch {
    // Audit logging must never break the request path
  }
}
