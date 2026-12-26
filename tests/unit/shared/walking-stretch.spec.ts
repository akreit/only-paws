import { describe, it, expect } from 'vitest'
import {
  BEST_TIME_OF_DAY_LABELS,
  BEST_TIME_OF_DAY_VALUES,
  formatCoordinatesLabel,
  isBestTimeOfDay,
  parseWalkingStretchAttributes,
  walkingStretchChips,
} from '#shared/utils/walking-stretch'

describe('walking-stretch shared utils', () => {
  it('validates bestTimeOfDay values', () => {
    for (const val of BEST_TIME_OF_DAY_VALUES) {
      expect(isBestTimeOfDay(val)).toBe(true)
      expect(BEST_TIME_OF_DAY_LABELS[val]).toBeTruthy()
    }
    expect(isBestTimeOfDay('MIDNIGHT')).toBe(false)
    expect(isBestTimeOfDay(null)).toBe(false)
    expect(isBestTimeOfDay(123)).toBe(false)
  })

  it('builds walking chips only for WALKING_STRETCH locations', () => {
    expect(
      walkingStretchChips({
        type: 'PARK',
        sidewalkLowTraffic: true,
        shadedWellLit: true,
        bestTimeOfDay: 'EARLY_MORNING',
      })
    ).toEqual([])

    expect(
      walkingStretchChips({
        type: 'WALKING_STRETCH',
        sidewalkLowTraffic: true,
        shadedWellLit: false,
        bestTimeOfDay: 'EARLY_MORNING',
      })
    ).toEqual([
      { key: 'sidewalkLowTraffic', label: 'Sidewalk / low traffic: Yes' },
      { key: 'shadedWellLit', label: 'Shaded / well-lit: No' },
      { key: 'bestTimeOfDay', label: 'Best time: Early morning' },
    ])
  })

  it('omits null/unknown attributes from walking chips', () => {
    expect(
      walkingStretchChips({
        type: 'WALKING_STRETCH',
        sidewalkLowTraffic: null,
        shadedWellLit: undefined,
        bestTimeOfDay: null,
      })
    ).toEqual([])
  })

  it('formats a city-agnostic coordinate fallback label', () => {
    expect(formatCoordinatesLabel(48.85661, 2.35222)).toBe('Pinned area (48.8566, 2.3522)')
  })

  it('parses valid walking stretch attributes and rejects invalid values', () => {
    expect(
      parseWalkingStretchAttributes({
        sidewalkLowTraffic: true,
        shadedWellLit: null,
        bestTimeOfDay: 'EVENING',
      })
    ).toEqual({
      data: {
        sidewalkLowTraffic: true,
        shadedWellLit: null,
        bestTimeOfDay: 'EVENING',
      },
    })

    expect(parseWalkingStretchAttributes({ bestTimeOfDay: '' })).toEqual({
      data: { bestTimeOfDay: null },
    })

    expect(parseWalkingStretchAttributes({ sidewalkLowTraffic: 'yes' })).toEqual({
      error: 'sidewalkLowTraffic must be a boolean or null',
    })

    expect(parseWalkingStretchAttributes({ bestTimeOfDay: 'LATE_NIGHT' })).toEqual({
      error: 'Invalid bestTimeOfDay',
    })
  })
})
