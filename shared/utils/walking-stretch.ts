export const BEST_TIME_OF_DAY_VALUES = ['EARLY_MORNING', 'DAYTIME', 'EVENING', 'ANYTIME'] as const

export type BestTimeOfDayValue = (typeof BEST_TIME_OF_DAY_VALUES)[number]

export const BEST_TIME_OF_DAY_LABELS: Record<BestTimeOfDayValue, string> = {
  EARLY_MORNING: 'Early morning',
  DAYTIME: 'Daytime',
  EVENING: 'Evening',
  ANYTIME: 'Anytime',
}

export const MAX_LOCATION_NAME_LENGTH = 120
export const MAX_LOCATION_ADDRESS_LENGTH = 250
export const MAX_LOCATION_DESCRIPTION_LENGTH = 1000

export function isBestTimeOfDay(value: unknown): value is BestTimeOfDayValue {
  return typeof value === 'string' && (BEST_TIME_OF_DAY_VALUES as readonly string[]).includes(value)
}

export interface WalkingStretchChip {
  key: 'sidewalkLowTraffic' | 'shadedWellLit' | 'bestTimeOfDay'
  label: string
}

export interface WalkingStretchAttributeFields {
  type?: string | null
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: string | null
}

/**
 * Returns display chips for a walking stretch's set attributes.
 * Always returns an empty list for non-WALKING_STRETCH locations.
 */
export function walkingStretchChips(location: WalkingStretchAttributeFields): WalkingStretchChip[] {
  if (location.type !== 'WALKING_STRETCH') return []

  const chips: WalkingStretchChip[] = []

  if (typeof location.sidewalkLowTraffic === 'boolean') {
    chips.push({
      key: 'sidewalkLowTraffic',
      label: location.sidewalkLowTraffic
        ? 'Sidewalk / low traffic: Yes'
        : 'Sidewalk / low traffic: No',
    })
  }

  if (typeof location.shadedWellLit === 'boolean') {
    chips.push({
      key: 'shadedWellLit',
      label: location.shadedWellLit ? 'Shaded / well-lit: Yes' : 'Shaded / well-lit: No',
    })
  }

  if (isBestTimeOfDay(location.bestTimeOfDay)) {
    chips.push({
      key: 'bestTimeOfDay',
      label: `Best time: ${BEST_TIME_OF_DAY_LABELS[location.bestTimeOfDay]}`,
    })
  }

  return chips
}

/** City-agnostic fallback label when reverse geocoding is unavailable. */
export function formatCoordinatesLabel(lat: number, lng: number): string {
  return `Pinned area (${lat.toFixed(4)}, ${lng.toFixed(4)})`
}

export interface ParsedWalkingStretchAttributes {
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: BestTimeOfDayValue | null
}

export function parseWalkingStretchAttributes(
  input: Record<string, unknown>
): { data: ParsedWalkingStretchAttributes } | { error: string } {
  const data: ParsedWalkingStretchAttributes = {}

  for (const field of ['sidewalkLowTraffic', 'shadedWellLit'] as const) {
    const value = input[field]
    if (value === undefined) continue
    if (value !== null && typeof value !== 'boolean') {
      return { error: `${field} must be a boolean or null` }
    }
    data[field] = value
  }

  if (input.bestTimeOfDay !== undefined) {
    const value = input.bestTimeOfDay
    if (value === null || value === '') {
      data.bestTimeOfDay = null
    } else if (!isBestTimeOfDay(value)) {
      return { error: 'Invalid bestTimeOfDay' }
    } else {
      data.bestTimeOfDay = value
    }
  }

  return { data }
}
