import { destroyAdminSession } from "@/lib/admin-auth"
import { json } from "@/lib/api"

export async function POST() {
  await destroyAdminSession()
  return json({ ok: true })
}
