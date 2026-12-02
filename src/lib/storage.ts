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
