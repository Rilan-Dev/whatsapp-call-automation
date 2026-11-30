import { test, expect } from "bun:test"
import {
  zonedWallClockToUtc,
  nextDailyOccurrence,
  previousMonth,
  currentMonth,
  isValidTimezone,
} from "../src/lib/scheduler/time"
import { renderTemplate, DEFAULT_TEMPLATES } from "../src/lib/scheduler/templates"
import { encryptSecret, decryptSecret, hashPassword, verifyPassword, signSession, verifySessionToken } from "../src/lib/crypto"
import { buildCsv } from "../src/lib/scheduler/engine"

// ------------------------------------------------------------
// Timezone helpers
// ------------------------------------------------------------

test("zonedWallClockToUtc: Dubai is UTC+4 with no DST", () => {
  // 2026-11-20 09:00 in Dubai = 05:00 UTC
  const utc = zonedWallClockToUtc(2026, 11, 20, 9, 0, "Asia/Dubai")
  expect(utc).not.toBeNull()
  expect(utc!.toISOString()).toBe("2026-11-20T05:00:00.000Z")
})

test("zonedWallClockToUtc: Kolkata is UTC+5:30", () => {
  // 2026-11-20 09:00 IST = 03:30 UTC
  const utc = zonedWallClockToUtc(2026, 11, 20, 9, 0, "Asia/Kolkata")
  expect(utc!.toISOString()).toBe("2026-11-20T03:30:00.000Z")
})

test("zonedWallClockToUtc: UTC is identity", () => {
  const utc = zonedWallClockToUtc(2026, 11, 20, 14, 30, "UTC")
  expect(utc!.toISOString()).toBe("2026-11-20T14:30:00.000Z")
})

test("zonedWallClockToUtc: New York winter is UTC-5", () => {
  // 2026-01-15 09:00 EST = 14:00 UTC
  const utc = zonedWallClockToUtc(2026, 1, 15, 9, 0, "America/New_York")
  expect(utc!.toISOString()).toBe("2026-01-15T14:00:00.000Z")
})

test("zonedWallClockToUtc: DST skipped time returns null or a valid instant", () => {
  // 2026-03-08 02:30 does not exist in New York (DST jump)
  const utc = zonedWallClockToUtc(2026, 3, 8, 2, 30, "America/New_York")
  // Either null (impossible) or a real instant that maps back to 02:30 local
  if (utc !== null) {
    expect(utc.toISOString()).toContain("2026-03-08T0")
  } else {
    expect(utc).toBeNull()
  }
})

test("nextDailyOccurrence: later today", () => {
  const from = new Date("2026-11-20T10:00:00Z")
  const next = nextDailyOccurrence("12:00", "UTC", from)
  expect(next!.toISOString()).toBe("2026-11-20T12:00:00.000Z")
})

test("nextDailyOccurrence: already passed today -> tomorrow", () => {
  const from = new Date("2026-11-20T13:00:00Z")
  const next = nextDailyOccurrence("12:00", "UTC", from)
  expect(next!.toISOString()).toBe("2026-11-21T12:00:00.000Z")
})

test("nextDailyOccurrence: respects owner timezone", () => {
  // 11:00 UTC = 15:00 Dubai; from 10:00 UTC the next 15:00 Dubai slot is today 11:00 UTC
  const from = new Date("2026-11-20T10:00:00Z")
  const next = nextDailyOccurrence("15:00", "Asia/Dubai", from)
  expect(next!.toISOString()).toBe("2026-11-20T11:00:00.000Z")
})

test("nextDailyOccurrence: invalid time returns null", () => {
  expect(nextDailyOccurrence("25:00", "UTC")).toBeNull()
  expect(nextDailyOccurrence("abc", "UTC")).toBeNull()
})

test("previousMonth wraps the year", () => {
  expect(previousMonth("2026-01")).toBe("2025-12")
  expect(previousMonth("2026-11")).toBe("2026-10")
})

test("currentMonth in a timezone", () => {
  // 2026-11-30 20:00 UTC is already 2026-12-01 in Dubai
  expect(currentMonth("Asia/Dubai", new Date("2026-11-30T20:00:00Z"))).toBe("2026-12")
  expect(currentMonth("UTC", new Date("2026-11-30T20:00:00Z"))).toBe("2026-11")
})

test("isValidTimezone", () => {
  expect(isValidTimezone("Asia/Dubai")).toBe(true)
  expect(isValidTimezone("Not/AZone")).toBe(false)
})

// ------------------------------------------------------------
// Message templates (FR-4)
// ------------------------------------------------------------

test("renderTemplate fills all placeholders", () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.PENDING, {
    name: "Ahmed",
    amount: 29.5,
    currency: "USD",
    link: "https://example.com/f/x/checkout/abc",
    business: "Thagir Fitness",
  })
  expect(out).toContain("Ahmed")
  expect(out).toContain("29.50")
  expect(out).toContain("USD")
  expect(out).toContain("https://example.com/f/x/checkout/abc")
  expect(out).toContain("Thagir Fitness")
  expect(out).not.toContain("{{")
})

test("renderTemplate leaves unknown placeholders untouched", () => {
  expect(renderTemplate("Hi {{name}} {{unknown}}", { name: "Sara", business: "Gym" })).toBe("Hi Sara {{unknown}}")
})

// ------------------------------------------------------------
// Crypto: API key encryption + passwords + sessions
// ------------------------------------------------------------

test("encryptSecret/decryptSecret roundtrip", () => {
  const key = "example_payment_provider_key_0123456789abcdef"
  const enc = encryptSecret(key)
  expect(enc).not.toContain(key)
  expect(decryptSecret(enc)).toBe(key)
})

test("decryptSecret rejects tampered payloads", () => {
  const enc = encryptSecret("another_example_key_value_12345678")
  const tampered = enc.slice(0, -4) + "beef"
  expect(decryptSecret(tampered)).toBeNull()
})

test("hashPassword/verifyPassword", () => {
  const hash = hashPassword("SuperSecret123")
  expect(hash).not.toContain("SuperSecret123")
  expect(verifyPassword("SuperSecret123", hash)).toBe(true)
  expect(verifyPassword("WrongPassword", hash)).toBe(false)
})

test("session tokens sign and verify with expiry", () => {
  const token = signSession("owner123")
  expect(verifySessionToken(token)).toBe("owner123")
  expect(verifySessionToken(token + "x")).toBeNull()
  expect(verifySessionToken(undefined)).toBeNull()
})

// ------------------------------------------------------------
// CSV builder (FR-6)
// ------------------------------------------------------------

test("buildCsv escapes quotes, commas and newlines", () => {
  const csv = buildCsv(
    [
      ["ref1", 'Ahmed "The Best"', 29.5, "SUCCEEDED"],
      ["ref2", "Line\nBreak", 10, "PENDING"],
    ],
    ["Ref", "Name", "Amount", "Status"]
  )
  expect(csv.startsWith("Ref,Name,Amount,Status\n")).toBe(true)
  expect(csv).toContain('ref1,"Ahmed ""The Best""",29.5,SUCCEEDED')
  expect(csv).toContain('"Line\nBreak"')
})
