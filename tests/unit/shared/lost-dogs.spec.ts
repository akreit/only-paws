import { describe, it, expect } from 'vitest'
import {
  areaLabelFromGeocoderResults,
  buildLostDogMeta,
  cloudinaryTransformUrl,
  formatLostDogLocalTime,
  formatLostDogRelativeTime,
  isLostDogPhotoUrl,
  lostDogExpiresAt,
  lostDogMapsLink,
  lostDogState,
  lostDogStaticMapUrl,
  normalizePhoneNumber,
  telUrl,
  toOwnerLostDogPost,
  toPublicLostDogPost,
  validateLostDogArea,
  validateLostDogCoordinates,
  validateLostDogDescription,
  validateLostDogLastSeenAt,
  validateLostDogName,
  validateLostDogPhotos,
  whatsAppUrl,
} from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

const NOW = new Date('2027-01-10T12:00:00Z')
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const PHOTO = 'https://res.cloudinary.com/demo/image/upload/v1/biscuit.jpg'

function record(overrides: Record<string, unknown> = {}) {
  return createMockLostDogPost({
    lastSeenAt: new Date(NOW.getTime() - 2 * HOUR),
    expiresAt: new Date(NOW.getTime() + 10 * DAY),
    createdAt: new Date(NOW.getTime() - 20 * DAY),
    updatedAt: NOW,
    ...overrides,
  })
}

describe('normalizePhoneNumber', () => {
  it.each([
    ['+1 (555) 123-4567', '+15551234567'],
    ['+91 98765 43210', '+919876543210'],
    ['0044 20 7946 0958', '+442079460958'],
    ['+49.30.1234.5678', '+493012345678'],
  ])('normalizes %s to E.164', (input, expected) => {
    expect(normalizePhoneNumber(input)).toEqual({ ok: true, value: expected })
  })

  it.each([
    ['', 'required'],
    [undefined, 'required'],
    ['555 123 4567', 'country code'],
    ['+0 555 123 4567', 'valid'],
    ['+1 555', 'valid'],
    ['+1234567890123456', 'valid'],
    ['+1 555 CALL ME', 'valid'],
  ])('rejects %s', (input, error) => {
    const result = normalizePhoneNumber(input)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error.toLowerCase()).toContain(error)
  })

  it('builds tel: and wa.me links', () => {
    expect(telUrl('+15551234567')).toBe('tel:+15551234567')
    expect(whatsAppUrl('+91 98765-43210')).toBe('https://wa.me/919876543210')
  })
})

describe('lostDogState', () => {
  it('is ACTIVE while lost and before expiry', () => {
    expect(lostDogState({ status: 'LOST', expiresAt: new Date(NOW.getTime() + 1) }, NOW)).toBe(
      'ACTIVE'
    )
  })

  it('is EXPIRED at or after expiry (computed at read time)', () => {
    expect(lostDogState({ status: 'LOST', expiresAt: NOW }, NOW)).toBe('EXPIRED')
    expect(lostDogState({ status: 'LOST', expiresAt: '2027-01-01T00:00:00Z' }, NOW)).toBe('EXPIRED')
  })

  it('is FOUND regardless of expiry', () => {
    expect(lostDogState({ status: 'FOUND', expiresAt: new Date(NOW.getTime() + DAY) }, NOW)).toBe(
      'FOUND'
    )
    expect(lostDogState({ status: 'FOUND', expiresAt: new Date(0) }, NOW)).toBe('FOUND')
  })

  it('expires 30 days from now', () => {
    expect(lostDogExpiresAt(NOW).getTime() - NOW.getTime()).toBe(30 * DAY)
  })
})

describe('toPublicLostDogPost (redaction)', () => {
  it('keeps the phone only for active posts that show it', () => {
    const post = toPublicLostDogPost(record(), NOW)
    expect(post).toMatchObject({
      state: 'ACTIVE',
      contactPhone: '+15551234567',
      offerWhatsApp: true,
    })
    expect(post).not.toHaveProperty('ownerId')
    expect(post).not.toHaveProperty('showPhone')
  })

  it.each([
    ['showPhone=false', { showPhone: false }],
    ['found', { status: 'FOUND', foundAt: NOW }],
    ['expired', { expiresAt: new Date(NOW.getTime() - 1) }],
  ])('nulls the phone and WhatsApp when %s', (_label, overrides) => {
    const post = toPublicLostDogPost(record(overrides), NOW)
    expect(post.contactPhone).toBeNull()
    expect(post.offerWhatsApp).toBe(false)
    expect(JSON.stringify(post)).not.toContain('5551234567')
  })

  it('respects the WhatsApp toggle', () => {
    expect(toPublicLostDogPost(record({ offerWhatsApp: false }), NOW).offerWhatsApp).toBe(false)
  })

  it('serializes dates as ISO strings', () => {
    const post = toPublicLostDogPost(record({ status: 'FOUND', foundAt: NOW }), NOW)
    expect(post.foundAt).toBe(NOW.toISOString())
    expect(typeof post.lastSeenAt).toBe('string')
  })

  it('owner DTO always includes the phone and toggles', () => {
    const post = toOwnerLostDogPost(record({ status: 'FOUND', showPhone: false }), NOW)
    expect(post).toMatchObject({
      state: 'FOUND',
      contactPhone: '+15551234567',
      showPhone: false,
      offerWhatsApp: true,
    })
  })
})

describe('buildLostDogMeta', () => {
  const pageUrl = 'https://onlypaws.example/lost/lost-1'
  const meta = (overrides: Record<string, unknown> = {}) =>
    buildLostDogMeta(toPublicLostDogPost(record(overrides), NOW), { now: NOW, pageUrl })

  it('active with phone: LOST title, tap-to-call description, absolute photo', () => {
    const result = meta()
    expect(result.title).toBe('LOST: Biscuit')
    expect(result.ogTitle).toBe('LOST: Biscuit')
    expect(result.twitterTitle).toBe('LOST: Biscuit')
    expect(result.description).toBe(
      'Last seen near Kreuzberg, Berlin, 2 hours ago. Tap to call the owner.'
    )
    expect(result.ogDescription).toBe(result.description)
    expect(result.twitterDescription).toBe(result.description)
    expect(result.ogImage).toMatch(/^https:\/\/res\.cloudinary\.com\/.+\/upload\/c_fill/)
    expect(result.twitterImage).toBe(result.ogImage)
    expect(result.twitterCard).toBe('summary_large_image')
    expect(result.ogUrl).toBe(pageUrl)
  })

  it('active without phone: omits "Tap to call the owner."', () => {
    const result = meta({ showPhone: false })
    expect(result.title).toBe('LOST: Biscuit')
    expect(result.description).toBe('Last seen near Kreuzberg, Berlin, 2 hours ago.')
  })

  it('found: shows the found state', () => {
    const result = meta({ status: 'FOUND', foundAt: NOW })
    expect(result.ogTitle).toBe('FOUND: Biscuit')
    expect(result.ogDescription).toContain('back home')
    expect(result.ogDescription).not.toContain('call')
  })

  it('expired: says so and never offers a call', () => {
    const result = meta({ expiresAt: new Date(NOW.getTime() - 1) })
    expect(result.title).toBe('EXPIRED: Biscuit')
    expect(result.ogTitle).toBe('EXPIRED: Biscuit')
    expect(result.twitterTitle).toBe('EXPIRED: Biscuit')
    expect(result.description).toContain('This alert has expired.')
    expect(result.description).not.toContain('Tap to call')
  })

  it('handles posts without photos', () => {
    const post = { ...toPublicLostDogPost(record(), NOW), photoUrls: [] }
    expect(buildLostDogMeta(post, { now: NOW }).ogImage).toBeUndefined()
  })
})

describe('validation helpers', () => {
  it('accepts only Cloudinary https photo URLs', () => {
    expect(isLostDogPhotoUrl(PHOTO)).toBe(true)
    expect(isLostDogPhotoUrl('http://res.cloudinary.com/x.jpg')).toBe(false)
    expect(isLostDogPhotoUrl('https://example.com/x.jpg')).toBe(false)
    expect(isLostDogPhotoUrl('not a url')).toBe(false)
    expect(isLostDogPhotoUrl(42)).toBe(false)
  })

  it('requires 1-3 photos', () => {
    expect(validateLostDogPhotos([]).ok).toBe(false)
    expect(validateLostDogPhotos('x').ok).toBe(false)
    expect(validateLostDogPhotos([PHOTO]).ok).toBe(true)
    expect(validateLostDogPhotos([PHOTO, PHOTO, PHOTO]).ok).toBe(true)
    expect(validateLostDogPhotos([PHOTO, PHOTO, PHOTO, PHOTO]).ok).toBe(false)
  })

  it('limits the description to 280 characters (counting emoji as one)', () => {
    expect(validateLostDogDescription(undefined)).toEqual({ ok: true, value: null })
    expect(validateLostDogDescription('   ')).toEqual({ ok: true, value: null })
    expect(validateLostDogDescription('🐶'.repeat(280)).ok).toBe(true)
    expect(validateLostDogDescription('a'.repeat(281)).ok).toBe(false)
    expect(validateLostDogDescription(5).ok).toBe(false)
  })

  it('requires a dog name', () => {
    expect(validateLostDogName(' Biscuit ')).toEqual({ ok: true, value: 'Biscuit' })
    expect(validateLostDogName('').ok).toBe(false)
    expect(validateLostDogName('x'.repeat(61)).ok).toBe(false)
  })

  it('validates coordinates', () => {
    expect(validateLostDogCoordinates(12.9, 77.6).ok).toBe(true)
    expect(validateLostDogCoordinates(91, 0).ok).toBe(false)
    expect(validateLostDogCoordinates(0, Number.NaN).ok).toBe(false)
    expect(validateLostDogCoordinates('1', 2).ok).toBe(false)
  })

  it('validates the last-seen time', () => {
    expect(validateLostDogLastSeenAt(new Date(NOW.getTime() - HOUR), NOW).ok).toBe(true)
    expect(validateLostDogLastSeenAt(new Date(NOW.getTime() + 5 * 60 * 1000), NOW).ok).toBe(true)
    expect(validateLostDogLastSeenAt(new Date(NOW.getTime() + DAY), NOW).ok).toBe(false)
    expect(validateLostDogLastSeenAt(new Date(NOW.getTime() - 400 * DAY), NOW).ok).toBe(false)
    expect(validateLostDogLastSeenAt('nope', NOW).ok).toBe(false)
    expect(validateLostDogLastSeenAt(undefined, NOW).ok).toBe(false)
  })

  it('normalizes the area label and falls back to rounded coordinates', () => {
    const area = (input: unknown, lat = 1, lng = 2) => validateLostDogArea(input, lat, lng)
    expect(area('  Old   Town ')).toEqual({ ok: true, value: 'Old Town' })
    expect(area('x'.repeat(200))).toMatchObject({ ok: true, value: 'x'.repeat(120) })
    const fallback = { ok: true, value: 'the pinned area (12.346, -1.235)' }
    expect(area(undefined, 12.34567, -1.23456)).toEqual(fallback)
    expect(area('  ', 12.34567, -1.23456)).toEqual(fallback)
    // Editing resubmits the stored fallback label; it follows the pin
    expect(area('the pinned area (12.346, -1.235)', 12.34567, -1.23456)).toEqual(fallback)
    expect(area('the pinned area (12.346, -1.235)', 1, 2)).toEqual({
      ok: true,
      value: 'the pinned area (1.000, 2.000)',
    })
  })

  it.each([
    'Kreuzberg, Berlin',
    'Indiranagar',
    'Park Street',
    'Koramangala 4th Block',
    'Koramangala 4th Block, Bengaluru',
    'Sector 2',
    'District 1, Ho Chi Minh City',
    'HSR Layout Sector 2',
    'Alexanderplatz, Berlin',
    '5th Avenue, New York',
    'Île-de-France',
  ])('accepts the neighborhood label %s', (label) => {
    expect(validateLostDogArea(label, 1, 2)).toEqual({ ok: true, value: label })
  })

  it.each([
    '12 Oranienstraße',
    '221b Baker Street, London',
    '12-14 Oak Lane',
    'Oranienstraße 12, Berlin',
    'Park Street 5',
    'Main St 12, Springfield',
    'Oranienstraße, Kreuzberg, Berlin',
    'Kreuzberg, 10997 Berlin',
    'Springfield 62704-1234',
    'Indiranagar, Bengaluru 560 038',
    'Westminster, London SW1A 1AA',
    'Ottawa K1A 0B1',
    'Amsterdam 1012 AB',
    '9G8F+6X Berlin',
    '#12, Indiranagar',
    'No. 7, Indiranagar',
  ])('rejects the address-like label %s', (label) => {
    expect(validateLostDogArea(label, 1, 2)).toEqual({
      ok: false,
      error: 'Use a neighborhood or area name, not a street address',
    })
  })
})

describe('areaLabelFromGeocoderResults', () => {
  it('uses neighborhood + city and never street components', () => {
    const results = [
      {
        address_components: [
          { long_name: '12', types: ['street_number'] },
          { long_name: 'Oranienstraße', types: ['route'] },
          { long_name: 'Kreuzberg', types: ['sublocality_level_1', 'sublocality'] },
          { long_name: 'Berlin', types: ['locality'] },
        ],
      },
    ]
    expect(areaLabelFromGeocoderResults(results)).toBe('Kreuzberg, Berlin')
  })

  it('falls back to the city alone and de-duplicates', () => {
    expect(
      areaLabelFromGeocoderResults([
        { address_components: [{ long_name: 'Pune', types: ['locality'] }] },
        { address_components: [{ long_name: 'Pune', types: ['administrative_area_level_2'] }] },
      ])
    ).toBe('Pune')
  })

  it('returns null without usable components', () => {
    expect(areaLabelFromGeocoderResults(null)).toBeNull()
    expect(
      areaLabelFromGeocoderResults([{ address_components: [{ long_name: '1', types: ['route'] }] }])
    ).toBeNull()
  })
})

describe('time formatting', () => {
  it.each([
    [30 * 1000, 'just now'],
    [5 * 60 * 1000, '5 min ago'],
    [HOUR, '1 hour ago'],
    [3 * HOUR, '3 hours ago'],
    [DAY, '1 day ago'],
    [12 * DAY, '12 days ago'],
  ])('relative time %i ms ago is "%s"', (ago, expected) => {
    expect(formatLostDogRelativeTime(new Date(NOW.getTime() - ago), NOW)).toBe(expected)
  })

  it('formats local time in the requested zone', () => {
    const date = '2027-01-04T15:45:00Z'
    expect(formatLostDogLocalTime(date, { locale: 'en-US', timeZone: 'UTC' })).toBe(
      'Mon, Jan 4, 3:45 PM'
    )
    expect(formatLostDogLocalTime(date, { locale: 'en-US', timeZone: 'Asia/Kolkata' })).toBe(
      'Mon, Jan 4, 9:15 PM'
    )
  })
})

describe('media helpers', () => {
  it('inserts Cloudinary transforms only into Cloudinary URLs', () => {
    expect(cloudinaryTransformUrl(PHOTO, 'w_100')).toBe(
      'https://res.cloudinary.com/demo/image/upload/w_100/v1/biscuit.jpg'
    )
    expect(cloudinaryTransformUrl('https://example.com/upload/x.jpg', 'w_100')).toBe(
      'https://example.com/upload/x.jpg'
    )
  })

  it('builds a static map URL only with an API key', () => {
    expect(lostDogStaticMapUrl(1, 2, '')).toBeNull()
    const url = new URL(lostDogStaticMapUrl(52.52, 13.405, 'KEY') as string)
    expect(url.hostname).toBe('maps.googleapis.com')
    expect(url.searchParams.get('markers')).toBe('color:red|52.52000,13.40500')
    expect(url.searchParams.get('key')).toBe('KEY')
  })

  it('links to the pin in Maps', () => {
    expect(lostDogMapsLink(1, 2)).toBe(
      'https://www.google.com/maps/search/?api=1&query=1.00000,2.00000'
    )
  })
})
