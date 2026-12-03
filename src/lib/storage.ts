import fs from "fs/promises"
import os from "node:os"
import path from "path"

// ============================================================
// Recording file storage (FR-5.1).
//
// Files live under uploads/recordings locally (gitignored). On
// Vercel serverless the bundle filesystem is read-only, so the
// writable /tmp directory is used instead - consistent for the
// upload route, the preview/download route, the automation
// engine and the retry route, which all resolve through these
// helpers. In production these belong in object storage
// (S3/R2/...); the relative filePath stored in the database
// stays stable across both modes.
// ============================================================

export function recordingsDir(): string {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), "wca-uploads", "recordings")
  }
  return path.join(process.cwd(), "uploads", "recordings")
}

export async function ensureRecordingsDir(): Promise<string> {
  const dir = recordingsDir()
  await fs.mkdir(dir, { recursive: true })
  return dir
}

/** Resolve the absolute path of a stored recording file from its stored relative path. */
export function resolveRecordingPath(filePath: string): string {
  return path.join(recordingsDir(), path.basename(filePath))
}

/**
 * Materialize a recording for the call provider.
 *
 * Serverless builds keep the audio bytes in the database (Recording.data)
 * because local files are not shared between instances. Call providers
 * take a file path, so the bytes are written to the writable /tmp
 * directory once per instance and the path is returned. Falls back to
 * the legacy disk path when the file exists there (local dev).
 */
export async function materializeRecording(
  rec: { id: string; filePath: string; data?: Uint8Array | Buffer | null } | null | undefined,
  fileName: string
): Promise<string | null> {
  if (!rec) return null
  if (rec.data && rec.data.byteLength > 0) {
    const dir = path.join(os.tmpdir(), "wca-uploads", "recordings")
    await fs.mkdir(dir, { recursive: true })
    const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "recording"
    const abs = path.join(dir, `${rec.id}-${safe}`)
    try {
      await fs.access(abs)
    } catch {
      await fs.writeFile(abs, Buffer.from(rec.data))
    }
    return abs
  }
  const legacy = resolveRecordingPath(rec.filePath)
  try {
    await fs.access(legacy)
    return legacy
  } catch {
    return null
  }
}
