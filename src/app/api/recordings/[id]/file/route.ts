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

  const headers = {
    "Content-Type": recording.mimeType || "audio/mpeg",
    "Content-Disposition": `inline; filename="${recording.name.replace(/"/g, "")}"`,
    "Cache-Control": "private, max-age=3600",
  }

  // Serverless: audio bytes stored in the database (shared by all instances)
  if (recording.data && recording.data.byteLength > 0) {
    return new Response(new Uint8Array(recording.data), { headers })
  }

  // Local dev: serve the file from disk
  try {
    const abs = resolveRecordingPath(recording.filePath)
    const buf = await fs.readFile(abs)
    return new Response(new Uint8Array(buf), { headers })
  } catch {
    return notFound("Recording file missing")
  }
})
