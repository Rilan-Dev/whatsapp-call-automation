// ============================================================
// Seed the platform admin + backfill existing tenants with an
// ACTIVE subscription so the SaaS layer is fully operational.
// Idempotent - safe to run repeatedly.
//   Usage: node scripts/seed-admin.cjs
//   (optional env: ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD)
// ============================================================
const crypto = require("crypto")
const { PrismaClient } = require("@prisma/client")

// Absolute fallback so the seed works in any environment (the Prisma CLI
// resolves relative sqlite paths against the schema directory while the
// client resolves them against the cwd - absolute keeps both consistent).
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = `file:${process.cwd()}/db/custom.db`
}

const db = new PrismaClient()

function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `${salt.toString("hex")}:${hash.toString("hex")}`
}

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@callflow.app").toLowerCase()
  const name = process.env.ADMIN_NAME || "Platform Admin"
  const password = process.env.ADMIN_PASSWORD || "CallFlowAdmin#2025"

  // 1. Platform admin
  const existing = await db.platformAdmin.findUnique({ where: { email } })
  if (existing) {
    console.log(`admin already seeded: ${email}`)
  } else {
    await db.platformAdmin.create({ data: { email, name, passwordHash: hashPassword(password) } })
    console.log(`platform admin created: ${email} (password: ${password})`)
  }

  // 2. Backfill: existing tenants without a subscription get an ACTIVE
  //    12-month window so nothing gets blocked by the new enforcement.
  const owners = await db.owner.findMany({ include: { subscription: true } })
  let created = 0
  for (const owner of owners) {
    if (owner.subscription) continue
    const expiresAt = new Date(Date.now() + 365 * 86400000)
    await db.tenantSubscription.create({
      data: {
        ownerId: owner.id,
        plan: owner.plan === "PRO" ? "PRO" : "STANDARD",
        status: "ACTIVE",
        amount: 0,
        currency: "USD",
        billingPeriod: "MONTHLY",
        startsAt: new Date(),
        expiresAt,
        notes: "Grandfathered at SaaS launch (12-month window, no charge)",
      },
    })
    created++
  }
  console.log(`tenants: ${owners.length} total, ${created} backfilled with ACTIVE subscriptions`)

  await db.auditLog.create({
    data: {
      actor: "system:seed",
      action: "platform.seeded",
      meta: JSON.stringify({ admin: email, backfilled: created }),
    },
  })
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
