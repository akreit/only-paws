import { instagramProfileUrl, parseInstagramHandle } from './instagram'
import { roundToApprox } from './people'

export const BOARDING_SETUP_TYPES = ['FACILITY', 'HOME_BOARDING'] as const
export type BoardingSetupTypeValue = (typeof BOARDING_SETUP_TYPES)[number]

export const BOARDING_SERVICE_TYPES = ['DAYCARE_ONLY', 'OVERNIGHT_BOARDING', 'BOTH'] as const
export type BoardingServiceTypeValue = (typeof BOARDING_SERVICE_TYPES)[number]

export const BOARDING_SETUP_LABELS: Record<BoardingSetupTypeValue, string> = {
  FACILITY: 'Facility',
  HOME_BOARDING: 'Home boarding',
}

export const BOARDING_SERVICE_LABELS: Record<BoardingServiceTypeValue, string> = {
  DAYCARE_ONLY: 'Daycare only',
  OVERNIGHT_BOARDING: 'Overnight boarding',
  BOTH: 'Daycare & Overnight',
}

export function isBoardingSetupType(value: unknown): value is BoardingSetupTypeValue {
  return typeof value === 'string' && (BOARDING_SETUP_TYPES as readonly string[]).includes(value)
}

export function isBoardingServiceType(value: unknown): value is BoardingServiceTypeValue {
  return typeof value === 'string' && (BOARDING_SERVICE_TYPES as readonly string[]).includes(value)
}

/**
 * Formats the setup badge displayed on boarding cards and detail headers.
 * Home boarding listings always carry the "Approximate area" privacy label.
 */
export function formatBoardingSetupBadge(
  setupType: BoardingSetupTypeValue | string | null | undefined
): string | null {
  if (setupType === 'FACILITY') return 'Facility'
  if (setupType === 'HOME_BOARDING') return 'Home boarding · Approximate area'
  return null
}

export interface BoardingFactSource {
  type?: string | null
  boardingServiceType?: BoardingServiceTypeValue | string | null
  boardingCageFree?: boolean | null
  boardingOvernightStaff?: boolean | null
}

/** Returns concise display pills for any known boarding facts on a DAYCARE_BOARDING place. */
export function boardingFactPills(location: BoardingFactSource): string[] {
  if (location.type !== 'DAYCARE_BOARDING') return []

  const pills: string[] = []

  if (isBoardingServiceType(location.boardingServiceType)) {
    pills.push(BOARDING_SERVICE_LABELS[location.boardingServiceType])
  }

  if (location.boardingCageFree === true) {
    pills.push('Cage-free')
  } else if (location.boardingCageFree === false) {
    pills.push('Not cage-free')
  }

  if (location.boardingOvernightStaff === true) {
    pills.push('Overnight staff on site')
  } else if (location.boardingOvernightStaff === false) {
    pills.push('No overnight staff')
  }

  return pills
}

/**
 * Snaps home-boarding coordinates to a neighborhood-level (~1.1 km) grid so exact home
 * addresses are never persisted or exposed on the map.
 */
export function coarsenHomeBoardingCoordinates(latitude: number, longitude: number) {
  return roundToApprox(latitude, longitude)
}

export type SanitizedStringResult = { ok: true; value: string | null } | { ok: false }

/** Validates an optional http(s) URL; rejects javascript:, data:, and malformed URLs. */
export function sanitizeHttpUrl(input: unknown): SanitizedStringResult {
  if (input === null || input === undefined) return { ok: true, value: null }
  if (typeof input !== 'string') return { ok: false }

  const trimmed = input.trim()
  if (trimmed === '') return { ok: true, value: null }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false }
    }
    return { ok: true, value: trimmed }
  } catch {
    return { ok: false }
  }
}

/** Returns a safe http(s) URL string for href attributes, or null if unsafe/missing. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const result = sanitizeHttpUrl(url)
  return result.ok ? result.value : null
}

/**
 * Accepts either an Instagram handle ("@pawsboarding" / "pawsboarding") or a public
 * http(s)://instagram.com/<handle> URL and normalizes it to a bare handle.
 */
export function parseLocationInstagram(input: unknown): SanitizedStringResult {
  if (input === null || input === undefined) return { ok: true, value: null }
  if (typeof input !== 'string') return { ok: false }

  const trimmed = input.trim()
  if (trimmed === '') return { ok: true, value: null }

  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false }
      }
      const host = parsed.hostname.toLowerCase()
      if (host !== 'instagram.com' && host !== 'www.instagram.com' && host !== 'm.instagram.com') {
        return { ok: false }
      }
      const segments = parsed.pathname.split('/').filter(Boolean)
      const firstSegment = segments[0]
      if (!firstSegment || segments.length > 1) {
        return { ok: false }
      }
      return parseInstagramHandle(firstSegment)
    } catch {
      return { ok: false }
    }
  }

  return parseInstagramHandle(trimmed)
}

/** Builds a safe https://instagram.com/<handle> link from a stored handle or URL. */
export function safeInstagramUrl(input: string | null | undefined): string | null {
  if (!input) return null
  const parsed = parseLocationInstagram(input)
  if (!parsed.ok || !parsed.value) return null
  return instagramProfileUrl(parsed.value)
}

/**
 * Builds a safe tel: href from a phone string, rejecting unsafe schemes or non-phone characters.
 */
export function safeTelHref(phone: string | null | undefined): string | null {
  if (!phone) return null
  const trimmed = phone.trim()
  if (!trimmed || !/^[+\d\s\-().]+$/.test(trimmed)) return null
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 3) return null
  return `tel:${trimmed}`
}
