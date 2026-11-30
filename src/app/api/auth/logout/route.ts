import { destroySession } from "@/lib/auth"
import { json, serverError } from "@/lib/api"

export async function POST() {
  try {
    await destroySession()
    return json({ ok: true })
  } catch (err) {
    return serverError(err)
  }
}
