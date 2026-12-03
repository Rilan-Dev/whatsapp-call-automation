import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json, badRequest, notFound } from "@/lib/api"
import { createOrRenewSubscription, BILLING_PERIOD_MONTHS, PLAN_DEFAULT_PRICES } from "@/lib/subscription"

/**
 * Create or renew a tenant's subscription (the platform admin's
 * subscription payment flow). Optionally records the collected
 * platform payment in the same action.
 */
export const POST = withAdmin(async (admin, req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params
  const owner = await db.owner.findUnique({ where: { id } })
  if (!owner) return notFound("Tenant not found")

  const body = await req.json()
  const plan = String(body.plan ?? "STANDARD")
  const billingPeriod = String(body.billingPeriod ?? "MONTHLY")
  if (!["STANDARD", "PRO"].includes(plan)) return badRequest("Plan must be STANDARD or PRO")
  if (!(billingPeriod in BILLING_PERIOD_MONTHS)) return badRequest("Invalid billing period")

  const defaults = PLAN_DEFAULT_PRICES[plan] ?? PLAN_DEFAULT_PRICES.STANDARD
  const amount = body.amount !== undefined && body.amount !== "" ? Number(body.amount) : defaults.amount
  const currency = String(body.currency ?? defaults.currency).toUpperCase()
  if (!Number.isFinite(amount) || amount < 0) return badRequest("Amount must be a non-negative number")
  const months = body.months !== undefined && body.months !== "" ? Number(body.months) : undefined
  const notes = body.notes !== undefined ? String(body.notes) : undefined

  // Payment references are unique: reject a duplicate up front. Without
  // this check the unique constraint surfaces as a 500 AFTER the
  // subscription was already renewed (half-completed action).
  const ref = body.ref !== undefined && body.ref !== "" ? String(body.ref) : null
  if (ref) {
    const clash = await db.platformPayment.findUnique({ where: { ref } })
    if (clash) return badRequest(`A payment with reference "${ref}" already exists - use a unique reference`)
  }

  const sub = await createOrRenewSubscription({
    ownerId: id,
    plan,
    amount,
    currency,
    billingPeriod,
    months,
    notes,
    createdByAdminId: admin.id,
    actor: `admin:${admin.id}`,
  })

  // Record the money the admin collected for this renewal
  if (body.recordPayment) {
    await db.platformPayment.create({
      data: {
        ownerId: id,
        subscriptionId: sub.id,
        amount,
        currency,
        method: String(body.paymentMethod ?? "MANUAL"),
        status: "SUCCEEDED",
        ref,
        recordedByAdminId: admin.id,
      },
    })
  }

  return json({ ok: true, subscription: sub })
})
