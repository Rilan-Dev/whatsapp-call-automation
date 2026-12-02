import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { withAdmin, json, badRequest, notFound } from "@/lib/api"
import { audit } from "@/lib/audit"

/** Platform payment ledger (subscription money collected from tenants). */
export const GET = withAdmin(async (_admin, req: NextRequest) => {
  const take = Math.min(Number(req.nextUrl.searchParams.get("take") ?? 100), 200)
  const payments = await db.platformPayment.findMany({
    include: { owner: { select: { id: true, businessName: true } } },
    orderBy: { paidAt: "desc" },
    take,
  })
  const succeeded = await db.platformPayment.findMany({ where: { status: "SUCCEEDED" }, select: { amount: true, currency: true } })
  const total = succeeded.reduce((sum, p) => sum + p.amount, 0)

  return json({
    payments: payments.map((p) => ({
      id: p.id,
      ownerId: p.ownerId,
      businessName: p.owner.businessName,
      subscriptionId: p.subscriptionId,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      status: p.status,
      ref: p.ref,
      paidAt: p.paidAt,
    })),
    total,
  })
})

/** Record a platform payment the admin collected (cash, transfer, card...). */
export const POST = withAdmin(async (admin, req: NextRequest) => {
  const body = await req.json()
  const ownerId = String(body.ownerId ?? "")
  const amount = Number(body.amount)
  const method = String(body.method ?? "MANUAL")
  const status = String(body.status ?? "SUCCEEDED")

  if (!ownerId) return badRequest("A tenant is required")
  const owner = await db.owner.findUnique({ where: { id: ownerId } })
  if (!owner) return notFound("Tenant not found")
  if (!Number.isFinite(amount) || amount <= 0) return badRequest("Amount must be a positive number")
  if (!["MANUAL", "BANK_TRANSFER", "CARD", "CASH", "ONLINE"].includes(method)) return badRequest("Invalid payment method")
  if (!["SUCCEEDED", "FAILED", "REFUNDED"].includes(status)) return badRequest("Invalid payment status")

  const payment = await db.platformPayment.create({
    data: {
      ownerId,
      amount,
      currency: String(body.currency ?? "USD").toUpperCase(),
      method,
      status,
      ref: body.ref ? String(body.ref) : null,
      recordedByAdminId: admin.id,
    },
  })

  await audit({
    ownerId,
    actor: `admin:${admin.id}`,
    action: "platform.payment_recorded",
    target: payment.id,
    meta: { amount, currency: payment.currency, method, status },
  })

  return json({ ok: true, payment })
})
