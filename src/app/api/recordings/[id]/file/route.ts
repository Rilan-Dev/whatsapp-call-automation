import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, notFound } from "@/lib/api"
import { resolveRecordingPath } from "@/lib/storage"
import fs from "fs/promises"

/** Streams the owner's recorded voice (used to preview in the dashboard). */
export const GET = withOwner(async (ownerId, _req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const recording = await db.recording.findFirst({ where: { id, ownerId } })
  if (!recording) return notFound("Recording not found")

  try {
    const abs = resolveRecordingPath(recording.filePath)
    const buf = await fs.readFile(abs)
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": recording.mimeType || "audio/mpeg",
        "Content-Disposition": `inline; filename="${recording.name.replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=3600",
      },
    })
  } catch {
    return notFound("Recording file missing")
  }
})
