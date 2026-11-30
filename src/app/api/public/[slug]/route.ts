import { NextRequest } from "next/server"
import { db } from "@/lib/db"
import { json, notFound } from "@/lib/api"

/**
 * Public payment form data (FR-1.3): anyone clicking the
 * shareable link gets the live form with the owner's
 * subscription cards (FR-2.2).
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const form = await db.paymentForm.findUnique({
    where: { slug },
    include: {
      owner: { select: { businessName: true, name: true } },
    },
  })
  if (!form || !form.published) return notFound("Payment form not found")

  const cards = await db.subscriptionCard.findMany({
    where: { ownerId: form.ownerId, active: true },
    orderBy: { position: "asc" },
    select: { id: true, title: true, description: true, amount: true, currency: true },
  })

  return json({
    form: {
      slug: form.slug,
      provider: form.provider,
      businessName: form.owner.businessName,
      ownerName: form.owner.name,
      cards,
    },
  })
}
