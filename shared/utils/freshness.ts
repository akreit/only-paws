export const PLACE_CHECK_IN_STATUSES = ['CONFIRMED', 'TURNED_AWAY'] as const
export type PlaceCheckInStatusValue = (typeof PLACE_CHECK_IN_STATUSES)[number]

export const TURNED_AWAY_REASONS = [
  'NO_DOGS_ANYMORE',
  'SIZE_BREED_LIMIT',
  'DAY_TIME_RESTRICTION',
  'WEATHER_OUTDOOR_CLOSED',
] as const
export type TurnedAwayReasonValue = (typeof TURNED_AWAY_REASONS)[number]

export const TURNED_AWAY_REASON_LABELS: Record<TurnedAwayReasonValue, string> = {
  NO_DOGS_ANYMORE: 'No dogs anymore',
  SIZE_BREED_LIMIT: 'Size/breed limit',
  DAY_TIME_RESTRICTION: 'Day/time restriction',
  WEATHER_OUTDOOR_CLOSED: 'Weather/outdoor closed',
}

export const MAX_TIME_RESTRICTIONS_NOTE_LENGTH = 120
export const RECENT_TURNED_AWAY_WINDOW_DAYS = 30

export interface PlaceCheckInRecord {
  status: PlaceCheckInStatusValue
  reason: TurnedAwayReasonValue | null
  updatedAt: Date | string
  userId?: string
}

export interface UserPlaceCheckIn {
  status: PlaceCheckInStatusValue
  reason: TurnedAwayReasonValue | null
  updatedAt: string
}

export interface FreshnessSummary {
  lastConfirmedAt: string | null
  confirmedCount: number
  recentTurnedAwayCount: number
  latestTurnedAwayAt: string | null
  latestTurnedAwayReason: TurnedAwayReasonValue | null
  userCheckIn: UserPlaceCheckIn | null
}

export interface DealbreakerChip {
  key: 'coveredSeating' | 'largeDogsWelcome' | 'timeRestrictions'
  label: string
  tone: 'positive' | 'caution'
}

export interface DealbreakerFields {
  coveredSeating?: boolean | null
  largeDogsWelcome?: boolean | null
  hasTimeRestrictions?: boolean | null
  timeRestrictionsNote?: string | null
}

export function isPlaceCheckInStatus(value: unknown): value is PlaceCheckInStatusValue {
  return typeof value === 'string' && (PLACE_CHECK_IN_STATUSES as readonly string[]).includes(value)
}

export function isTurnedAwayReason(value: unknown): value is TurnedAwayReasonValue {
  return typeof value === 'string' && (TURNED_AWAY_REASONS as readonly string[]).includes(value)
}

function toValidDate(value: Date | string): Date | null {
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function summarizeFreshness(
  checkIns: ReadonlyArray<PlaceCheckInRecord> | null | undefined,
  currentUserId?: string | null,
  now: Date = new Date()
): FreshnessSummary {
  const rows = checkIns ?? []
  const cutoffMs = now.getTime() - RECENT_TURNED_AWAY_WINDOW_DAYS * 86_400_000

  let lastConfirmedMs = -Infinity
  let confirmedCount = 0
  let recentTurnedAwayCount = 0
  let latestTurnedAwayMs = -Infinity
  let latestTurnedAwayReason: TurnedAwayReasonValue | null = null
  let userCheckIn: UserPlaceCheckIn | null = null

  for (const row of rows) {
    const dt = toValidDate(row.updatedAt)
    if (!dt) continue
    const ms = dt.getTime()

    if (row.status === 'CONFIRMED') {
      confirmedCount += 1
      if (ms > lastConfirmedMs) {
        lastConfirmedMs = ms
      }
    } else if (row.status === 'TURNED_AWAY') {
      if (ms >= cutoffMs) {
        recentTurnedAwayCount += 1
        if (ms > latestTurnedAwayMs) {
          latestTurnedAwayMs = ms
          latestTurnedAwayReason = row.reason
        }
      }
    }

    if (currentUserId && row.userId === currentUserId) {
      userCheckIn = {
        status: row.status,
        reason: row.reason,
        updatedAt: dt.toISOString(),
      }
    }
  }

  return {
    lastConfirmedAt: Number.isFinite(lastConfirmedMs)
      ? new Date(lastConfirmedMs).toISOString()
      : null,
    confirmedCount,
    recentTurnedAwayCount,
    latestTurnedAwayAt: Number.isFinite(latestTurnedAwayMs)
      ? new Date(latestTurnedAwayMs).toISOString()
      : null,
    latestTurnedAwayReason,
    userCheckIn,
  }
}

export function formatFreshnessRelativeTime(
  isoDate: string | Date,
  now: Date = new Date()
): string {
  const dt = toValidDate(isoDate)
  if (!dt) return ''

  const diffMs = Math.max(0, now.getTime() - dt.getTime())
  const diffDays = Math.floor(diffMs / 86_400_000)

  if (diffDays === 0) return 'today'
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 30) return `${diffDays} days ago`

  const sameYear = dt.getFullYear() === now.getFullYear()
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(dt)
}

export function locationDealbreakerChips(location: DealbreakerFields): DealbreakerChip[] {
  const chips: DealbreakerChip[] = []

  if (location.coveredSeating === true) {
    chips.push({ key: 'coveredSeating', label: 'Covered seating', tone: 'positive' })
  } else if (location.coveredSeating === false) {
    chips.push({ key: 'coveredSeating', label: 'No covered seating', tone: 'caution' })
  }

  if (location.largeDogsWelcome === true) {
    chips.push({ key: 'largeDogsWelcome', label: 'Large dogs OK', tone: 'positive' })
  } else if (location.largeDogsWelcome === false) {
    chips.push({ key: 'largeDogsWelcome', label: 'Small dogs only', tone: 'caution' })
  }

  if (location.hasTimeRestrictions === false) {
    chips.push({ key: 'timeRestrictions', label: 'No time restrictions', tone: 'positive' })
  } else if (location.hasTimeRestrictions === true) {
    const note = location.timeRestrictionsNote?.trim()
    chips.push({
      key: 'timeRestrictions',
      label: note ? note : 'Time/day restrictions',
      tone: 'caution',
    })
  }

  return chips
}

/**
 * Sanitizes a raw phone string into a safe RFC 3966 `tel:` href.
 * Keeps a single optional leading `+` and digits only; returns null if fewer than 3 digits remain.
 */
export function sanitizeTelHref(phone: string | null | undefined): string | null {
  if (typeof phone !== 'string') return null
  const trimmed = phone.trim()
  if (!trimmed) return null

  const hasLeadingPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 3) return null

  return `tel:${hasLeadingPlus ? '+' : ''}${digits}`
}
