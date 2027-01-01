export const LOST_DOG_STATUSES = ['LOST', 'FOUND'] as const
export type LostDogStatus = (typeof LOST_DOG_STATUSES)[number]

/** Read-time state: expiry is derived from `expiresAt`, never written by a job. */
export type LostDogState = 'ACTIVE' | 'FOUND' | 'EXPIRED'

export const LOST_DOG_ACTIVE_DAYS = 30
export const LOST_DOG_ACTIVE_MS = LOST_DOG_ACTIVE_DAYS * 24 * 60 * 60 * 1000
export const MAX_ACTIVE_LOST_DOG_POSTS = 2
export const MIN_LOST_DOG_PHOTOS = 1
export const MAX_LOST_DOG_PHOTOS = 3
export const MAX_LOST_DOG_DESCRIPTION_LENGTH = 280
export const MAX_LOST_DOG_NAME_LENGTH = 60
export const MAX_LOST_DOG_AREA_LENGTH = 120
/** How far in the future a last-seen time may be (clock skew between devices). */
const LAST_SEEN_FUTURE_TOLERANCE_MS = 10 * 60 * 1000
/** Last-seen times older than this are almost certainly typos. */
const LAST_SEEN_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

export function lostDogExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + LOST_DOG_ACTIVE_MS)
}

export function lostDogState(
  post: { status: LostDogStatus | string; expiresAt: Date | string },
  now: Date = new Date()
): LostDogState {
  if (post.status === 'FOUND') return 'FOUND'
  return new Date(post.expiresAt).getTime() > now.getTime() ? 'ACTIVE' : 'EXPIRED'
}

// ---------------------------------------------------------------------------
// Phone numbers
// ---------------------------------------------------------------------------

/**
 * Normalizes a phone number to E.164 (`+` and 8-15 digits, no leading zero country code).
 * A country code is required (`+…` or the international `00…` prefix) so numbers work
 * from anywhere, without assuming the poster's country.
 */
export function normalizePhoneNumber(input: unknown): Result<string> {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, error: 'Contact phone is required' }
  }
  let compact = input.trim().replace(/[\s().-]/g, '')
  if (compact.startsWith('00')) compact = `+${compact.slice(2)}`
  if (!compact.startsWith('+')) {
    return { ok: false, error: 'Include your country code, e.g. +1 or +91' }
  }
  if (!/^\+[1-9]\d{7,14}$/.test(compact)) {
    return {
      ok: false,
      error: 'Enter a valid phone number with country code, e.g. +1 555 123 4567',
    }
  }
  return { ok: true, value: compact }
}

export function telUrl(phone: string): string {
  return `tel:${phone}`
}

/** wa.me wants the full international number as digits only (no `+`, spaces or dashes). */
export function whatsAppUrl(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`
}

// ---------------------------------------------------------------------------
// Input validation (shared by the create form and the API)
// ---------------------------------------------------------------------------

export function isLostDogPhotoUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 500) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'res.cloudinary.com'
  } catch {
    return false
  }
}

export function validateLostDogPhotos(input: unknown): Result<string[]> {
  if (!Array.isArray(input) || input.length < MIN_LOST_DOG_PHOTOS) {
    return { ok: false, error: 'Add at least one photo' }
  }
  if (input.length > MAX_LOST_DOG_PHOTOS) {
    return { ok: false, error: `Add at most ${MAX_LOST_DOG_PHOTOS} photos` }
  }
  if (!input.every(isLostDogPhotoUrl)) {
    return { ok: false, error: 'Photos must be uploaded images' }
  }
  return { ok: true, value: input as string[] }
}

export function validateLostDogDescription(input: unknown): Result<string | null> {
  if (input === undefined || input === null) return { ok: true, value: null }
  if (typeof input !== 'string') return { ok: false, error: 'Description must be text' }
  const trimmed = input.trim()
  if (!trimmed) return { ok: true, value: null }
  if (Array.from(trimmed).length > MAX_LOST_DOG_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: `Description must be at most ${MAX_LOST_DOG_DESCRIPTION_LENGTH} characters`,
    }
  }
  return { ok: true, value: trimmed }
}

export function validateLostDogName(input: unknown): Result<string> {
  const trimmed = typeof input === 'string' ? input.trim() : ''
  if (!trimmed) return { ok: false, error: "Dog's name is required" }
  if (Array.from(trimmed).length > MAX_LOST_DOG_NAME_LENGTH) {
    return { ok: false, error: `Name must be at most ${MAX_LOST_DOG_NAME_LENGTH} characters` }
  }
  return { ok: true, value: trimmed }
}

export function validateLostDogCoordinates(
  latitude: unknown,
  longitude: unknown
): Result<{ latitude: number; longitude: number }> {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return { ok: false, error: 'Drop a pin where your dog was last seen' }
  }
  return { ok: true, value: { latitude, longitude } }
}

export function validateLostDogLastSeenAt(input: unknown, now: Date = new Date()): Result<Date> {
  const date = typeof input === 'string' || input instanceof Date ? new Date(input) : null
  if (!date || Number.isNaN(date.getTime())) {
    return { ok: false, error: 'Last-seen time is required' }
  }
  if (date.getTime() > now.getTime() + LAST_SEEN_FUTURE_TOLERANCE_MS) {
    return { ok: false, error: 'Last-seen time cannot be in the future' }
  }
  if (date.getTime() < now.getTime() - LAST_SEEN_MAX_AGE_MS) {
    return { ok: false, error: 'Last-seen time is too far in the past' }
  }
  return { ok: true, value: date }
}

const AREA_FALLBACK_PATTERN = /^the pinned area \(-?\d+\.\d+, -?\d+\.\d+\)$/
// Street words; the German forms also match as compound suffixes ("Hauptstraße")
const STREET_WORD_PATTERN =
  /\b(street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|highway|hwy|way|court|ct|place|pl|terrace|calle|rue|via|avenida|marg)\b|(straße|strasse|str|gasse|weg|allee|platz|damm|ring)\b/i
// A cardinal number such as a house number ("12", "12a"); ordinals like "4th" do not match
const CARDINAL_NUMBER_PATTERN = /\b\d+[a-z]?\b/i
const ADDRESS_PATTERNS = [
  /\d{4,}/, // postal codes (10997, 560034) and other long numbers
  /\b\d{3} \d{3}\b/, // spaced Indian PIN codes (560 034)
  /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/, // UK postcodes (SW1A 1AA)
  /\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/, // Canadian postal codes (K1A 0B1)
  /\b\d{4} ?[A-Z]{2}\b/, // Dutch postal codes (1012 AB)
  /[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]*/i, // plus codes (9G8F+6X)
  /#\s*\d|\bno\.?\s*\d/i, // "#12", "No. 12"
]

/**
 * Neighborhood / area label only; falls back to a rounded-coordinates label. The client
 * derives it from the reverse geocoder ("Kreuzberg, Berlin"), so anything that looks like a
 * street address (house numbers, postal or plus codes, more than "area, city") is rejected.
 */
export function validateLostDogArea(
  input: unknown,
  latitude: number,
  longitude: number
): Result<string> {
  const trimmed = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : ''
  // Edits resubmit a stored fallback label; regenerate it so it always follows the pin
  if (!trimmed || AREA_FALLBACK_PATTERN.test(trimmed)) {
    return { ok: true, value: `the pinned area (${latitude.toFixed(3)}, ${longitude.toFixed(3)})` }
  }
  const label = Array.from(trimmed).slice(0, MAX_LOST_DOG_AREA_LENGTH).join('')
  const parts = label.split(',').map((part) => part.trim())
  const addressLike =
    parts.length > 2 ||
    ADDRESS_PATTERNS.some((pattern) => pattern.test(label)) ||
    parts.some(
      (part) =>
        // Leading house number ("12 Main", "12-14 Oak")
        /^\d+[a-z]?(\s*[-/]\s*\d+[a-z]?)?(\s|$)/i.test(part) ||
        (STREET_WORD_PATTERN.test(part) && CARDINAL_NUMBER_PATTERN.test(part))
    )
  if (addressLike) {
    return { ok: false, error: 'Use a neighborhood or area name, not a street address' }
  }
  return { ok: true, value: label }
}

interface GeocoderResultLike {
  types?: string[]
  address_components?: { long_name: string; types: string[] }[]
}

// Most to least specific; street-level components are never used
const AREA_COMPONENT_TYPES = [
  'neighborhood',
  'sublocality_level_1',
  'sublocality',
  'postal_town',
  'locality',
  'administrative_area_level_3',
  'administrative_area_level_2',
]

/**
 * Picks a neighborhood / area label ("Kreuzberg, Berlin") from reverse-geocoder results,
 * deliberately ignoring street numbers and routes so no address is ever stored.
 */
export function areaLabelFromGeocoderResults(results: GeocoderResultLike[] | null): string | null {
  const components = (results ?? []).flatMap((result) => result.address_components ?? [])
  const find = (types: string[]) =>
    types
      .map((type) => components.find((component) => component.types.includes(type))?.long_name)
      .find(Boolean)

  const area = find(AREA_COMPONENT_TYPES.slice(0, 3))
  const city = find(AREA_COMPONENT_TYPES.slice(3))
  const parts = [area, city].filter((part, index, all): part is string =>
    Boolean(part && all.indexOf(part) === index)
  )
  return parts.length ? parts.join(', ') : null
}

// ---------------------------------------------------------------------------
// Serialization / redaction
// ---------------------------------------------------------------------------

export interface LostDogPostRecord {
  id: string
  ownerId: string
  dogName: string
  photoUrls: string[]
  latitude: number
  longitude: number
  areaLabel: string
  lastSeenAt: Date | string
  description: string | null
  contactPhone: string
  showPhone: boolean
  offerWhatsApp: boolean
  status: LostDogStatus | string
  foundAt: Date | string | null
  expiresAt: Date | string
  createdAt: Date | string
  updatedAt: Date | string
}

export interface PublicLostDogPost {
  id: string
  dogName: string
  photoUrls: string[]
  latitude: number
  longitude: number
  areaLabel: string
  lastSeenAt: string
  description: string | null
  state: LostDogState
  /** Only set while ACTIVE and the owner chose to show it; otherwise always null */
  contactPhone: string | null
  offerWhatsApp: boolean
  foundAt: string | null
  expiresAt: string
  createdAt: string
}

export interface OwnerLostDogPost extends Omit<PublicLostDogPost, 'contactPhone'> {
  contactPhone: string
  showPhone: boolean
}

const iso = (value: Date | string) => new Date(value).toISOString()

function baseLostDogPost(post: LostDogPostRecord, state: LostDogState) {
  return {
    id: post.id,
    dogName: post.dogName,
    photoUrls: [...post.photoUrls],
    latitude: post.latitude,
    longitude: post.longitude,
    areaLabel: post.areaLabel,
    lastSeenAt: iso(post.lastSeenAt),
    description: post.description,
    state,
    foundAt: post.foundAt ? iso(post.foundAt) : null,
    expiresAt: iso(post.expiresAt),
    createdAt: iso(post.createdAt),
  }
}

/**
 * Public DTO. The phone number is copied only for ACTIVE posts with showPhone on;
 * found, expired or hidden numbers are null so they never reach the client payload.
 */
export function toPublicLostDogPost(
  post: LostDogPostRecord,
  now: Date = new Date()
): PublicLostDogPost {
  const state = lostDogState(post, now)
  const phoneVisible = state === 'ACTIVE' && post.showPhone === true
  return {
    ...baseLostDogPost(post, state),
    contactPhone: phoneVisible ? post.contactPhone : null,
    offerWhatsApp: phoneVisible && post.offerWhatsApp === true,
  }
}

/** Owner-only DTO (from `/api/lost-dogs/mine` and owner mutations) so they can edit everything. */
export function toOwnerLostDogPost(
  post: LostDogPostRecord,
  now: Date = new Date()
): OwnerLostDogPost {
  return {
    ...baseLostDogPost(post, lostDogState(post, now)),
    contactPhone: post.contactPhone,
    showPhone: post.showPhone,
    offerWhatsApp: post.offerWhatsApp,
  }
}

// ---------------------------------------------------------------------------
// Time formatting
// ---------------------------------------------------------------------------

export function formatLostDogRelativeTime(date: Date | string, now: Date = new Date()): string {
  const diffMs = now.getTime() - new Date(date).getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

/** Local wall-clock time of the viewer (or the given time zone), e.g. "Mon, Jan 4, 3:45 PM". */
export function formatLostDogLocalTime(
  date: Date | string,
  options: { locale?: string; timeZone?: string } = {}
): string {
  return new Intl.DateTimeFormat(options.locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(new Date(date))
}

// ---------------------------------------------------------------------------
// Link previews & lightweight media
// ---------------------------------------------------------------------------

/** Inserts a Cloudinary transformation (e.g. `c_fill,w_1200,h_630`) into a delivery URL. */
export function cloudinaryTransformUrl(url: string, transform: string): string {
  const marker = '/upload/'
  const index = url.indexOf(marker)
  if (index === -1 || !url.includes('res.cloudinary.com')) return url
  return `${url.slice(0, index + marker.length)}${transform}/${url.slice(index + marker.length)}`
}

export interface LostDogMeta {
  title: string
  description: string
  ogTitle: string
  ogDescription: string
  ogImage: string | undefined
  ogUrl: string | undefined
  ogType: 'article'
  twitterCard: 'summary_large_image'
  twitterTitle: string
  twitterDescription: string
  twitterImage: string | undefined
}

/**
 * Open Graph / Twitter tags for a (public, already redacted) lost-dog post. Pure so each
 * state's link preview is unit-tested; `pageUrl` must be absolute.
 */
export function buildLostDogMeta(
  post: Pick<
    PublicLostDogPost,
    'dogName' | 'areaLabel' | 'lastSeenAt' | 'photoUrls' | 'state' | 'contactPhone'
  >,
  { now = new Date(), pageUrl }: { now?: Date; pageUrl?: string } = {}
): LostDogMeta {
  let title: string
  let description: string

  if (post.state === 'FOUND') {
    title = `FOUND: ${post.dogName}`
    description = `${post.dogName} is back home. Thank you for sharing!`
  } else {
    title = `${post.state === 'EXPIRED' ? 'EXPIRED' : 'LOST'}: ${post.dogName}`
    const lastSeen = `Last seen near ${post.areaLabel}, ${formatLostDogRelativeTime(post.lastSeenAt, now)}.`
    if (post.state === 'EXPIRED') {
      description = `${lastSeen} This alert has expired.`
    } else {
      description = post.contactPhone ? `${lastSeen} Tap to call the owner.` : lastSeen
    }
  }

  const photo = post.photoUrls[0]
  const image = photo ? cloudinaryTransformUrl(photo, 'c_fill,g_auto,w_1200,h_630') : undefined

  return {
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: image,
    ogUrl: pageUrl,
    ogType: 'article',
    twitterCard: 'summary_large_image',
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: image,
  }
}

/** A small static map image (no Maps JS) for the public page; null without an API key. */
export function lostDogStaticMapUrl(
  latitude: number,
  longitude: number,
  apiKey: string | null | undefined,
  { width = 600, height = 300, zoom = 15 } = {}
): string | null {
  if (!apiKey) return null
  const point = `${latitude.toFixed(5)},${longitude.toFixed(5)}`
  const params = new URLSearchParams({
    center: point,
    zoom: String(zoom),
    size: `${width}x${height}`,
    scale: '2',
    markers: `color:red|${point}`,
    key: apiKey,
  })
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`
}

export function lostDogMapsLink(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude.toFixed(5)},${longitude.toFixed(5)}`
}
