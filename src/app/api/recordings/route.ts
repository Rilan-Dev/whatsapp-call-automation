import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withOwner, json, badRequest } from "@/lib/api"
import { ensureRecordingsDir } from "@/lib/storage"
import { audit } from "@/lib/audit"
import crypto from "crypto"
import fs from "fs/promises"
import path from "path"

export const GET = withOwner(async (ownerId) => {
  const recordings = await db.recording.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
  })
  return json({ recordings })
})

/**
 * FR-5.1: the owner provides a recorded voice for the call.
 * Upload accepts common audio formats; files are stored under
 * uploads/recordings (gitignored; object storage in production).
 */
export const POST = withOwner(async (ownerId, req: NextRequest) => {
  const form = await req.formData()
  const file = form.get("file")
  const name = String(form.get("name") ?? "").trim()

  if (!(file instanceof File)) return badRequest("An audio file is required")
  const allowed = ["audio/", "video/ogg", "application/ogg", "video/webm", "video/mp4"]
  if (!allowed.some((p) => file.type.startsWith(p) || file.type === p)) {
    return badRequest(`Unsupported file type: ${file.type || "unknown"}. Upload an audio file (mp3, wav, m4a, ogg, webm).`)
  }
  if (file.size > 20 * 1024 * 1024) return badRequest("Recording must be under 20 MB")

  const dir = await ensureRecordingsDir()
  const ext = path.extname(file.name) || guessExt(file.type)
  const id = crypto.randomBytes(8).toString("hex")
  const stored = `${id}${ext}`
  const filePath = path.join(dir, stored)
  const buf = Buffer.from(await file.arrayBuffer())
  // Best effort local disk copy (local dev preview); serverless builds
  // rely on the database copy below, the only storage shared by all
  // serverless instances.
  try {
    await fs.writeFile(filePath, buf)
  } catch {
    // read-only filesystem (serverless) - the database copy is authoritative
  }

  const recording = await db.recording.create({
    data: {
      ownerId,
      name: name || file.name || `Recording ${new Date().toISOString().slice(0, 10)}`,
      mimeType: file.type || "audio/mpeg",
      sizeBytes: buf.length,
      filePath: `uploads/recordings/${stored}`,
      data: buf,
    },
  })
  await audit({ ownerId, action: "recording.uploaded", target: recording.id, meta: { name: recording.name, size: buf.length } })
  return json({ ok: true, recording })
})

function guessExt(mime: string): string {
  const map: Record<string, string> = {
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mp4": ".m4a",
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "video/webm": ".webm",
    "video/mp4": ".mp4",
  }
  return map[mime] ?? ".mp3"
}
