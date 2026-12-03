import { PrismaClient } from '@prisma/client'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SEED_DB_BASE64 } from './seed-db'

// ============================================================
// Database URL resolution.
//
// Run modes, in priority order:
// 1. Hosted Postgres (e.g. Neon): DATABASE_URL_POOLED is
//    preferred for serverless functions (pgbouncer-friendly);
//    pgbouncer params are appended for Prisma when missing.
//    All serverless instances share this one database.
// 2. Vercel serverless without a hosted database (demo mode):
//    the bundle filesystem is read-only, so a SQLite database
//    restored from the build-time seed (src/lib/seed-db.ts)
//    lives in the writable /tmp directory. NOTE: serverless
//    instances do NOT share /tmp - this mode is per-instance
//    and resets on cold starts, suitable for demos only.
// 3. Local development / the self-hosted standalone pipeline:
//    project-relative SQLite file at db/custom.db (unchanged).
// ============================================================

function postgresUrlWithPoolingParams(url: string): string {
  // Prisma over a Neon/Supabase pooled (pgbouncer) endpoint:
  // prepared statements must be disabled and one connection per
  // function instance avoids exhausting the pool.
  if (url.includes('pgbouncer=true')) return url
  return url + (url.includes('?') ? '&' : '?') + 'pgbouncer=true&connection_limit=1'
}

function resolveDatabaseUrl(): string {
  const pooled = process.env.DATABASE_URL_POOLED
  const configured = pooled || process.env.DATABASE_URL

  // Hosted database URLs pass through (pooled preferred for serverless)
  if (configured && !configured.startsWith('file:')) {
    return postgresUrlWithPoolingParams(configured)
  }

  if (process.env.VERCEL) {
    const dir = path.join(os.tmpdir(), 'wca-db')
    const dbFile = path.join(dir, 'custom.db')
    if (!fs.existsSync(dbFile)) {
      if (!SEED_DB_BASE64) {
        throw new Error(
          'Seed database missing: scripts/build-vercel.cjs must run during the build to generate src/lib/seed-db.ts'
        )
      }
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(dbFile, Buffer.from(SEED_DB_BASE64, 'base64'))
    }
    // connection_limit=1 serializes queries through a single SQLite
    // connection, avoiding "database is locked" errors when concurrent
    // requests share one warm function instance.
    return `file:${dbFile}?connection_limit=1`
  }

  // Local / standalone: keep the historical behavior. Absolute path:
  // Prisma's CLI resolves relative sqlite paths against the schema
  // directory while the runtime client resolves them against the cwd -
  // a relative fallback would point to two different files in build
  // vs runtime.
  if (!configured) {
    process.env.DATABASE_URL = `file:${process.cwd()}/db/custom.db`
  }
  return process.env.DATABASE_URL as string
}

process.env.DATABASE_URL = resolveDatabaseUrl()

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
