import { describe, expect, it } from 'vitest'
import {
  boardingFactPills,
  coarsenHomeBoardingCoordinates,
  formatBoardingSetupBadge,
  parseLocationInstagram,
  safeExternalUrl,
  safeInstagramUrl,
  safeTelHref,
  sanitizeHttpUrl,
} from '../../../shared/utils/boarding'

describe('shared/utils/boarding', () => {
  describe('formatBoardingSetupBadge', () => {
    it('formats FACILITY and HOME_BOARDING labels', () => {
      expect(formatBoardingSetupBadge('FACILITY')).toBe('Facility')
      expect(formatBoardingSetupBadge('HOME_BOARDING')).toBe('Home boarding · Approximate area')
      expect(formatBoardingSetupBadge(null)).toBeNull()
      expect(formatBoardingSetupBadge(undefined)).toBeNull()
      expect(formatBoardingSetupBadge('OTHER')).toBeNull()
    })
  })

  describe('boardingFactPills', () => {
    it('returns pills only for DAYCARE_BOARDING locations', () => {
      expect(
        boardingFactPills({
          type: 'PARK',
          boardingServiceType: 'BOTH',
          boardingCageFree: true,
          boardingOvernightStaff: true,
        })
      ).toEqual([])
    })

    it('returns pills for known boarding facts and omits unknown/null facts', () => {
      expect(
        boardingFactPills({
          type: 'DAYCARE_BOARDING',
          boardingServiceType: 'BOTH',
          boardingCageFree: true,
          boardingOvernightStaff: true,
        })
      ).toEqual(['Daycare & Overnight', 'Cage-free', 'Overnight staff on site'])

      expect(
        boardingFactPills({
          type: 'DAYCARE_BOARDING',
          boardingServiceType: 'DAYCARE_ONLY',
          boardingCageFree: false,
          boardingOvernightStaff: false,
        })
      ).toEqual(['Daycare only', 'Not cage-free', 'No overnight staff'])

      expect(
        boardingFactPills({
          type: 'DAYCARE_BOARDING',
          boardingServiceType: 'OVERNIGHT_BOARDING',
          boardingCageFree: null,
          boardingOvernightStaff: undefined,
        })
      ).toEqual(['Overnight boarding'])
    })
  })

  describe('coarsenHomeBoardingCoordinates', () => {
    it('snaps coordinates to an approximate grid and is idempotent', () => {
      const exactLat = 37.774929
      const exactLng = -122.419416
      const coarsened = coarsenHomeBoardingCoordinates(exactLat, exactLng)

      expect(coarsened.latitude).not.toBe(exactLat)
      expect(coarsened.longitude).not.toBe(exactLng)
      expect(Math.abs(coarsened.latitude - exactLat)).toBeLessThanOrEqual(0.01)
      expect(coarsenHomeBoardingCoordinates(coarsened.latitude, coarsened.longitude)).toEqual(
        coarsened
      )
    })
  })

  describe('sanitizeHttpUrl & safeExternalUrl', () => {
    it('accepts http and https URLs and clears blank values', () => {
      expect(sanitizeHttpUrl('https://example.com')).toEqual({
        ok: true,
        value: 'https://example.com',
      })
      expect(sanitizeHttpUrl('  http://boarding.example.org/info  ')).toEqual({
        ok: true,
        value: 'http://boarding.example.org/info',
      })
      expect(sanitizeHttpUrl('')).toEqual({ ok: true, value: null })
      expect(sanitizeHttpUrl(null)).toEqual({ ok: true, value: null })
    })

    it('rejects javascript:, data:, and malformed URLs', () => {
      expect(sanitizeHttpUrl('javascript:alert(1)')).toEqual({ ok: false })
      expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toEqual({ ok: false })
      expect(sanitizeHttpUrl('not-a-url')).toEqual({ ok: false })
      expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
      expect(safeExternalUrl('https://example.com')).toBe('https://example.com')
    })
  })

  describe('parseLocationInstagram & safeInstagramUrl', () => {
    it('normalizes handles and public instagram.com URLs', () => {
      expect(parseLocationInstagram('@Paws_Boarding')).toEqual({
        ok: true,
        value: 'paws_boarding',
      })
      expect(parseLocationInstagram('https://www.instagram.com/Paws.Home/')).toEqual({
        ok: true,
        value: 'paws.home',
      })
      expect(parseLocationInstagram('https://instagram.com/pawsdaycare')).toEqual({
        ok: true,
        value: 'pawsdaycare',
      })
      expect(parseLocationInstagram('  ')).toEqual({ ok: true, value: null })
      expect(safeInstagramUrl('@pawsdaycare')).toBe('https://instagram.com/pawsdaycare')
    })

    it('rejects non-instagram URLs, subpaths, and unsafe schemes', () => {
      expect(parseLocationInstagram('https://evil.example/paws')).toEqual({ ok: false })
      expect(parseLocationInstagram('https://instagram.com/p/abc123')).toEqual({ ok: false })
      expect(parseLocationInstagram('javascript:alert(1)')).toEqual({ ok: false })
      expect(parseLocationInstagram('bad handle!')).toEqual({ ok: false })
      expect(safeInstagramUrl('javascript:alert(1)')).toBeNull()
    })
  })

  describe('safeTelHref', () => {
    it('builds tel: href for valid phone numbers and rejects unsafe input', () => {
      expect(safeTelHref('+1 555-123-4567')).toBe('tel:+1 555-123-4567')
      expect(safeTelHref('5551234567')).toBe('tel:5551234567')
      expect(safeTelHref('javascript:alert(1)')).toBeNull()
      expect(safeTelHref('12')).toBeNull()
      expect(safeTelHref('')).toBeNull()
    })
  })
})
