// ============================================================
// Seed database module (Vercel serverless support).
//
// This file is a PLACEHOLDER in the repository. During the
// Vercel build, scripts/build-vercel.cjs regenerates it with
// the base64 contents of a freshly built SQLite database
// (schema + platform admin + backfilled subscriptions), and
// src/lib/db.ts restores that database into the writable /tmp
// directory on every cold serverless start.
//
// An empty string means "no seed available". Local development
// and the self-hosted standalone pipeline never read this
// module - they use db/custom.db directly.
// ============================================================

export const SEED_DB_BASE64 = ""
