import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, notFound, requestOrigin } from "@/lib/api"
import { getWhatsAppProvider } from "@/lib/providers/whatsapp"
import { getCallProvider } from "@/lib/providers/telephony"
import path from "path"
import { audit } from "@/lib/audit"

/** Retry a failed work item from the attention panel. */
export const POST = withOwner(async (ownerId, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const run = await db.automationRun.findFirst({
    where: { id, ownerId },
    include: { member: true, schedule: { include: { recording: true } } },
  })
  if (!run) return notFound("Run not found")
  if (run.status !== "FAILED") return json({ ok: true, skipped: true, reason: "Only failed runs can be retried" })

  if (run.channel === "CALL") {
    const recording = run.schedule?.recording ?? null
    const abs = recording ? path.join(process.cwd(), "uploads", "recordings", path.basename(recording.filePath)) : null
    const result = await getCallProvider().placeCall(run.member?.phone ?? "", recording?.name ?? "recording", abs)
    await db.automationRun.update({
      where: { id },
      data: {
        status: result.ok ? "COMPLETED" : "FAILED",
        detail: `${result.detail} | retried`,
        sentAt: new Date(),
      },
    })
  } else {
    const result = await getWhatsAppProvider().sendMessage(run.member?.phone ?? "", run.content ?? "")
    await db.automationRun.update({
      where: { id },
      data: { status: result.ok ? "SENT" : "FAILED", detail: `${result.detail} | retried`, sentAt: new Date() },
    })
  }

  await audit({ ownerId, action: "run.retried", target: id })
  const updated = await db.automationRun.findUnique({ where: { id } })
  return json({ ok: true, run: updated })
})
