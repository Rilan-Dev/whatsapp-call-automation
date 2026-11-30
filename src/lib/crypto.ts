import crypto from "crypto"

// ============================================================
// Credential encryption (AES-256-GCM) - payment provider API
// keys are encrypted at rest (Doable reference pattern)
// ============================================================

function getKey(): Buffer {
  const secret = process.env.APP_ENCRYPTION_KEY || "dev-encryption-key"
  // Derive a stable 32-byte key from the configured secret
  return crypto.createHash("sha256").update(secret).digest()
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv)
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`
}

export function decryptSecret(payload: string): string | null {
  try {
    const [ivHex, tagHex, encHex] = payload.split(":")
    const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"))
    decipher.setAuthTag(Buffer.from(tagHex, "hex"))
    const dec = Buffer.concat([
      decipher.update(Buffer.from(encHex, "hex")),
      decipher.final(),
    ])
    return dec.toString("utf8")
  } catch {
    return null
  }
}

// ============================================================
// Password hashing (scrypt, built into Node - no extra deps)
// ============================================================

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `${salt.toString("hex")}:${hash.toString("hex")}`
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [saltHex, hashHex] = stored.split(":")
    const salt = Buffer.from(saltHex, "hex")
    const expected = Buffer.from(hashHex, "hex")
    const actual = crypto.scryptSync(password, salt, expected.length)
    return crypto.timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

// ============================================================
// Signed session tokens (HMAC-SHA256)
// ============================================================

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || "dev-secret-change-me"
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url")
}

export function signSession(ownerId: string, ttlSeconds = 7 * 24 * 3600): string {
  const payload = b64url(JSON.stringify({ sub: ownerId, exp: Date.now() + ttlSeconds * 1000 }))
  const sig = crypto.createHmac("sha256", getAuthSecret()).update(payload).digest("base64url")
  return `${payload}.${sig}`
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null
  const [payload, sig] = token.split(".")
  if (!payload || !sig) return null
  const expected = crypto.createHmac("sha256", getAuthSecret()).update(payload).digest("base64url")
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
    if (typeof data.sub !== "string" || typeof data.exp !== "number") return null
    if (Date.now() > data.exp) return null
    return data.sub
  } catch {
    return null
  }
}
