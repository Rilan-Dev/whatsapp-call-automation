// ============================================================
// Timezone helpers (BRD open item 5: the timezone decision is
// not final; V1 stores every instant in UTC and interprets
// schedule inputs in the owner's IANA timezone, default UTC).
// ============================================================

/** Parts of a date as seen in a given IANA timezone. */
function zonedParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
  const parts: Record<string, number> = {}
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== "literal") parts[p.type] = Number(p.value)
  }
  // Intl can return hour "24" for midnight in some zones
  if (parts.hour === 24) parts.hour = 0
  return parts
}

/**
 * Convert a wall-clock time in `timeZone` to the matching UTC instant.
 * Uses iterative convergence so DST transitions are handled.
 * Returns null for impossible times (skipped by DST).
 */
export function zonedWallClockToUtc(
  year: number,
  month: number, // 1-12
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date | null {
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0)
  let ts = naive
  for (let i = 0; i < 3; i++) {
    const parts = zonedParts(new Date(ts), timeZone)
    // The instant at which the zone's wall clock would read "naive as UTC"
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    )
    const offsetError = asUtc - naive
    if (offsetError === 0) return new Date(ts)
    ts -= offsetError
  }
  // Not converged - the wall-clock time does not exist (DST skip)
  const final = zonedParts(new Date(ts), timeZone)
  if (
    final.year === year &&
    final.month === month &&
    final.day === day &&
    final.hour === hour &&
    final.minute === minute
  ) {
    return new Date(ts)
  }
  return null
}

/** "YYYY-MM-DD" for a date as seen in the timezone. */
export function zonedDateString(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone)
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`
}

/**
 * Next UTC instant at or after `from` whose local time in `timeZone`
 * equals `timeOfDay` ("HH:MM").
 */
export function nextDailyOccurrence(timeOfDay: string, timeZone: string, from: Date = new Date()): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(timeOfDay.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  if (hour > 23 || minute > 59) return null

  // Candidate 1: today (in the zone). Candidate 2: tomorrow.
  for (let addDays = 0; addDays <= 2; addDays++) {
    const base = new Date(from.getTime() + addDays * 24 * 3600 * 1000)
    const p = zonedParts(base, timeZone)
    const candidate = zonedWallClockToUtc(p.year, p.month, p.day, hour, minute, timeZone)
    if (candidate && candidate.getTime() > from.getTime() - 60_000) {
      return candidate
    }
  }
  return null
}

/** Current month "YYYY-MM" as seen in the timezone. */
export function currentMonth(timeZone: string, at: Date = new Date()): string {
  const p = zonedParts(at, timeZone)
  return `${p.year}-${String(p.month).padStart(2, "0")}`
}

/** Previous month "YYYY-MM" relative to "YYYY-MM". */
export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(Date.UTC(y, m - 2, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
}

/** Validate an IANA timezone name. */
export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz })
    return true
  } catch {
    return false
  }
}
