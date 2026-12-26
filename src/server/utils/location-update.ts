import {
  type BoardingServiceType,
  type BoardingSetupType,
  LocationType,
  type BestTimeOfDay,
} from '@prisma/client'
import {
  isBoardingServiceType,
  isBoardingSetupType,
  parseLocationInstagram,
} from '#shared/utils/boarding'

const LOCATION_TYPES: string[] = Object.values(LocationType)

export const MAX_BREED_RESTRICTIONS_LENGTH = 500

/** The only fields a place may change after creation; everything else stays immutable. */
const EDITABLE_FIELDS = [
  'type',
  'leashRequired',
  'offLeashArea',
  'breedRestrictions',
  'amenities',
  'instagramHandle',
  'boardingSetupType',
  'boardingServiceType',
  'boardingCageFree',
  'boardingOvernightStaff',
  'sidewalkLowTraffic',
  'shadedWellLit',
  'bestTimeOfDay',
  'coveredSeating',
  'largeDogsWelcome',
  'hasTimeRestrictions',
  'timeRestrictionsNote',
]

export interface DealbreakerUpdateData {
  coveredSeating?: boolean | null
  largeDogsWelcome?: boolean | null
  hasTimeRestrictions?: boolean | null
  timeRestrictionsNote?: string | null
}

export interface LocationUpdateData extends DealbreakerUpdateData {
  type?: LocationType
  leashRequired?: boolean | null
  offLeashArea?: boolean | null
  breedRestrictions?: string | null
  /** JSON-encoded string array, as stored in the database */
  amenities?: string | null
  instagramHandle?: string | null
  boardingSetupType?: BoardingSetupType | null
  boardingServiceType?: BoardingServiceType | null
  boardingCageFree?: boolean | null
  boardingOvernightStaff?: boolean | null
  latitude?: number
  longitude?: number
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: BestTimeOfDay | null
}

export type LocationUpdateResult = { data: LocationUpdateData } | { error: string }

export function parseDealbreakerFields(
  input: Record<string, unknown>
): { data: DealbreakerUpdateData } | { error: string } {
  const data: DealbreakerUpdateData = {}

  for (const field of ['coveredSeating', 'largeDogsWelcome', 'hasTimeRestrictions'] as const) {
    const value = input[field]
    if (value === undefined) continue
    if (value !== null && typeof value !== 'boolean') {
      return { error: `${field} must be a boolean or null` }
    }
    data[field] = value
  }

  if (input.timeRestrictionsNote !== undefined) {
    const value = input.timeRestrictionsNote
    if (value !== null && typeof value !== 'string') {
      return { error: 'timeRestrictionsNote must be a string or null' }
    }
    const trimmed = value?.trim() ?? ''
    if (trimmed.length > MAX_TIME_RESTRICTIONS_NOTE_LENGTH) {
      return {
        error: `timeRestrictionsNote must be at most ${MAX_TIME_RESTRICTIONS_NOTE_LENGTH} characters`,
      }
    }
    data.timeRestrictionsNote = trimmed || null
  }

  // When restrictions are explicitly None (false) or Unknown (null), never keep a stale note
  if (data.hasTimeRestrictions === false || data.hasTimeRestrictions === null) {
    if (data.timeRestrictionsNote) {
      return { error: 'timeRestrictionsNote can only be set when hasTimeRestrictions is true' }
    }
    data.timeRestrictionsNote = null
  }

  return { data }
}

/** Validates a PATCH /api/locations/[id] body without touching the database. */
export function parseLocationUpdate(body: unknown): LocationUpdateResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid input' }
  }

  const input = body as Record<string, unknown>
  const unknownFields = Object.keys(input).filter((key) => !EDITABLE_FIELDS.includes(key))
  if (unknownFields.length > 0) {
    return { error: `Fields cannot be updated: ${unknownFields.join(', ')}` }
  }

  const data: LocationUpdateData = {}

  if (input.type !== undefined) {
    if (!LOCATION_TYPES.includes(input.type as string)) {
      return { error: 'Invalid location type' }
    }
    data.type = input.type as LocationType
  }

  for (const field of [
    'leashRequired',
    'offLeashArea',
    'boardingCageFree',
    'boardingOvernightStaff',
  ] as const) {
    const value = input[field]
    if (value === undefined) continue
    if (value !== null && typeof value !== 'boolean') {
      return { error: `${field} must be a boolean or null` }
    }
    data[field] = value
  }

  if (input.boardingSetupType !== undefined) {
    const value = input.boardingSetupType
    if (value === null) {
      data.boardingSetupType = null
    } else if (isBoardingSetupType(value)) {
      data.boardingSetupType = value as BoardingSetupType
    } else {
      return { error: 'Invalid boarding setup type' }
    }
  }

  if (input.boardingServiceType !== undefined) {
    const value = input.boardingServiceType
    if (value === null) {
      data.boardingServiceType = null
    } else if (isBoardingServiceType(value)) {
      data.boardingServiceType = value as BoardingServiceType
    } else {
      return { error: 'Invalid boarding service type' }
    }
  }

  if (input.instagramHandle !== undefined) {
    const parsed = parseLocationInstagram(input.instagramHandle)
    if (!parsed.ok) {
      return { error: 'Invalid Instagram handle or URL' }
    }
    data.instagramHandle = parsed.value
  }

  if (input.breedRestrictions !== undefined) {
    const value = input.breedRestrictions
    if (value !== null && typeof value !== 'string') {
      return { error: 'breedRestrictions must be a string or null' }
    }
    const trimmed = value?.trim() ?? ''
    if (trimmed.length > MAX_BREED_RESTRICTIONS_LENGTH) {
      return {
        error: `breedRestrictions must be at most ${MAX_BREED_RESTRICTIONS_LENGTH} characters`,
      }
    }
    data.breedRestrictions = trimmed || null
  }

  if (input.amenities !== undefined) {
    const value = input.amenities
    if (value === null) {
      data.amenities = null
    } else {
      if (!Array.isArray(value) || !value.every((a) => AMENITIES_OPTIONS.includes(a))) {
        return { error: 'amenities must be an array of known amenities or null' }
      }
      data.amenities = JSON.stringify([...new Set<string>(value)])
    }
  }

  const walkingParsed = parseWalkingStretchAttributes(input)
  if ('error' in walkingParsed) {
    return { error: walkingParsed.error }
  }
  if (walkingParsed.data.sidewalkLowTraffic !== undefined) {
    data.sidewalkLowTraffic = walkingParsed.data.sidewalkLowTraffic
  }
  if (walkingParsed.data.shadedWellLit !== undefined) {
    data.shadedWellLit = walkingParsed.data.shadedWellLit
  }
  if (walkingParsed.data.bestTimeOfDay !== undefined) {
    data.bestTimeOfDay = walkingParsed.data.bestTimeOfDay as BestTimeOfDay | null
  }
  const dealbreakers = parseDealbreakerFields(input)
  if ('error' in dealbreakers) {
    return dealbreakers
  }
  Object.assign(data, dealbreakers.data)

  if (Object.keys(data).length === 0) {
    return { error: 'At least one field to update is required' }
  }

  return { data }
}
