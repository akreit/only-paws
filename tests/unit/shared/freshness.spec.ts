import { describe, expect, it } from 'vitest'
import {
  formatFreshnessRelativeTime,
  isPlaceCheckInStatus,
  isTurnedAwayReason,
  locationDealbreakerChips,
  sanitizeTelHref,
  summarizeFreshness,
} from '#shared/utils/freshness'

describe('shared freshness utilities', () => {
  it('validates statuses and turned-away reasons', () => {
    expect(isPlaceCheckInStatus('CONFIRMED')).toBe(true)
    expect(isPlaceCheckInStatus('TURNED_AWAY')).toBe(true)
    expect(isPlaceCheckInStatus('MAYBE')).toBe(false)

    expect(isTurnedAwayReason('NO_DOGS_ANYMORE')).toBe(true)
    expect(isTurnedAwayReason('SIZE_BREED_LIMIT')).toBe(true)
    expect(isTurnedAwayReason('DAY_TIME_RESTRICTION')).toBe(true)
    expect(isTurnedAwayReason('WEATHER_OUTDOOR_CLOSED')).toBe(true)
    expect(isTurnedAwayReason('OTHER')).toBe(false)
  })

  it('summarizes confirmed and recent turned-away check-ins', () => {
    const now = new Date('2026-12-26T12:00:00.000Z')
    const summary = summarizeFreshness(
      [
        {
          status: 'CONFIRMED',
          reason: null,
          updatedAt: '2026-12-22T12:00:00.000Z',
          userId: 'u1',
        },
        {
          status: 'CONFIRMED',
          reason: null,
          updatedAt: '2026-12-24T12:00:00.000Z',
          userId: 'u2',
        },
        {
          status: 'TURNED_AWAY',
          reason: 'DAY_TIME_RESTRICTION',
          updatedAt: '2026-12-25T12:00:00.000Z',
          userId: 'u3',
        },
        // Older than 30 days: excluded from recentTurnedAwayCount
        {
          status: 'TURNED_AWAY',
          reason: 'NO_DOGS_ANYMORE',
          updatedAt: '2026-11-01T12:00:00.000Z',
          userId: 'u4',
        },
      ],
      'u3',
      now
    )

    expect(summary).toEqual({
      lastConfirmedAt: '2026-12-24T12:00:00.000Z',
      confirmedCount: 2,
      recentTurnedAwayCount: 1,
      latestTurnedAwayAt: '2026-12-25T12:00:00.000Z',
      latestTurnedAwayReason: 'DAY_TIME_RESTRICTION',
      userCheckIn: {
        status: 'TURNED_AWAY',
        reason: 'DAY_TIME_RESTRICTION',
        updatedAt: '2026-12-25T12:00:00.000Z',
      },
    })
  })

  it('formats freshness relative times cleanly', () => {
    const now = new Date('2026-12-26T12:00:00.000Z')
    expect(formatFreshnessRelativeTime('2026-12-26T10:00:00.000Z', now)).toBe('today')
    expect(formatFreshnessRelativeTime('2026-12-25T11:00:00.000Z', now)).toBe('1 day ago')
    expect(formatFreshnessRelativeTime('2026-12-22T11:00:00.000Z', now)).toBe('4 days ago')
    expect(formatFreshnessRelativeTime('2026-10-15T11:00:00.000Z', now)).toBe('Oct 15')
  })

  it('builds dealbreaker chips only for set fields', () => {
    expect(locationDealbreakerChips({})).toEqual([])
    expect(
      locationDealbreakerChips({
        coveredSeating: true,
        largeDogsWelcome: true,
        hasTimeRestrictions: true,
        timeRestrictionsNote: 'Weekdays only',
      })
    ).toEqual([
      { key: 'coveredSeating', label: 'Covered seating', tone: 'positive' },
      { key: 'largeDogsWelcome', label: 'Large dogs OK', tone: 'positive' },
      { key: 'timeRestrictions', label: 'Weekdays only', tone: 'caution' },
    ])
    expect(
      locationDealbreakerChips({
        coveredSeating: false,
        largeDogsWelcome: false,
        hasTimeRestrictions: false,
      })
    ).toEqual([
      { key: 'coveredSeating', label: 'No covered seating', tone: 'caution' },
      { key: 'largeDogsWelcome', label: 'Small dogs only', tone: 'caution' },
      { key: 'timeRestrictions', label: 'No time restrictions', tone: 'positive' },
    ])
  })

  it('sanitizes tel: hrefs safely', () => {
    expect(sanitizeTelHref('+1 (555) 123-4567')).toBe('tel:+15551234567')
    expect(sanitizeTelHref('555-123-4567')).toBe('tel:5551234567')
    expect(sanitizeTelHref('javascript:alert(1)')).toBeNull()
    expect(sanitizeTelHref('12')).toBeNull()
    expect(sanitizeTelHref('   ')).toBeNull()
    expect(sanitizeTelHref(null)).toBeNull()
  })
})
