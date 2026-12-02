import { PrismaClient } from '@prisma/client'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SEED_DB_BASE64 } from './seed-db'

// ============================================================
// Database URL resolution.
//
// Three supported run modes:
// 1. Vercel serverless (process.env.VERCEL set): the bundle
//    filesystem is read-only, so the SQLite database lives in
//    the writable /tmp directory. On the first request per
//    instance it is restored from the build-time seed database
//    embedded in the bundle (see scripts/build-vercel.cjs and
//    src/lib/seed-db.ts). All App Router routes share one
//    serverless function, so they share the same /tmp database
//    for the lifetime of the warm instance.
// 2. A non-file DATABASE_URL (e.g. hosted Postgres): used
//    exactly as configured.
// 3. Local development / the self-hosted standalone pipeline:
//    project-relative SQLite file at db/custom.db (previous
//    behavior, unchanged).
// ============================================================

function resolveDatabaseUrl(): string {
  const configured = process.env.DATABASE_URL

  // Hosted database URLs pass through untouched
  if (configured && !configured.startsWith('file:')) {
    return configured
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
