import { describe, it, expect, beforeEach } from 'vitest'
import { PUBLIC_USER_SELECT } from '#server/utils/public-user'
import { CHECK_IN_SUMMARY_SELECT } from '#server/utils/location'
import { setupServerMocks, createMockEvent } from '../../../../helpers/server'

const mocks = setupServerMocks()

const handler = (await import('#server/api/locations/[id].patch')).default

describe('PATCH /api/locations/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation((opts: { statusCode: number; message: string }) => {
      const err = new Error(opts.message) as Error & { statusCode: number }
      err.statusCode = opts.statusCode
      return err
    })
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.getRouterParam.mockReturnValue('loc-1')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
  })

  async function expectStatus(statusCode: number, message: string) {
    await expect(handler(createMockEvent())).rejects.toThrow(message)
    expect(mocks.createError).toHaveBeenCalledWith(expect.objectContaining({ statusCode, message }))
    expect(mocks.prisma.location.update).not.toHaveBeenCalled()
  }

  it('rejects signed-out users', async () => {
    mocks.requireAuth.mockRejectedValue(new Error('Unauthorized'))

    await expect(handler(createMockEvent())).rejects.toThrow('Unauthorized')
    expect(mocks.prisma.location.update).not.toHaveBeenCalled()
  })

  it('returns 400 when the id is missing', async () => {
    mocks.getRouterParam.mockReturnValue(undefined)
    mocks.readBody.mockResolvedValue({ type: 'PARK' })

    await expectStatus(400, 'Location ID is required')
  })

  it('returns 400 for an invalid type', async () => {
    mocks.readBody.mockResolvedValue({ type: 'NOPE' })

    await expectStatus(400, 'Invalid location type')
  })

  it('returns 400 for invalid field values', async () => {
    mocks.readBody.mockResolvedValue({ leashRequired: 'yes' })

    await expectStatus(400, 'leashRequired must be a boolean or null')
  })

  it('returns 400 for an unknown amenity', async () => {
    mocks.readBody.mockResolvedValue({ amenities: ['Patio', 'Hot tub'] })

    await expectStatus(400, 'amenities must be an array of known amenities or null')
  })

  it('returns 400 for an empty body', async () => {
    mocks.readBody.mockResolvedValue({})

    await expectStatus(400, 'At least one field to update is required')
  })

  it('rejects immutable fields', async () => {
    mocks.readBody.mockResolvedValue({ type: 'PARK', name: 'Renamed', createdById: 'user-2' })

    await expectStatus(400, 'Fields cannot be updated: name, createdById')
  })

  it('returns 404 when the location does not exist', async () => {
    mocks.readBody.mockResolvedValue({ type: 'PARK' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)

    await expectStatus(404, 'Location not found')
  })

  it('updates only the validated fields and returns the detail shape with averageRating', async () => {
    mocks.readBody.mockResolvedValue({
      type: 'CAFE',
      leashRequired: true,
      breedRestrictions: '  ',
      amenities: ['Patio', 'Patio'],
    })
    mocks.prisma.location.findUnique.mockResolvedValue({ id: 'loc-1' })
    mocks.prisma.location.update.mockResolvedValue({
      id: 'loc-1',
      type: 'CAFE',
      reviews: [{ rating: 4 }, { rating: 5 }],
    })

    const result = await handler(createMockEvent())

    expect(mocks.prisma.location.update).toHaveBeenCalledWith({
      where: { id: 'loc-1' },
      data: {
        type: 'CAFE',
        leashRequired: true,
        breedRestrictions: null,
        amenities: JSON.stringify(['Patio']),
      },
      include: {
        photos: {
          include: { uploader: { select: PUBLIC_USER_SELECT } },
          orderBy: { createdAt: 'desc' },
        },
        reviews: {
          include: { author: { select: PUBLIC_USER_SELECT } },
          orderBy: { createdAt: 'desc' },
        },
        checkIns: { select: CHECK_IN_SUMMARY_SELECT },
        _count: { select: { reviews: true, photos: true, favorites: true } },
      },
    })
    expect(result).toMatchObject({ id: 'loc-1', type: 'CAFE', averageRating: 4.5 })
  })

  it('updates boarding facts and coarsens coordinates when switching to HOME_BOARDING', async () => {
    mocks.readBody.mockResolvedValue({
      boardingSetupType: 'HOME_BOARDING',
      boardingServiceType: 'BOTH',
      boardingCageFree: true,
      boardingOvernightStaff: false,
      instagramHandle: 'https://instagram.com/cozyboarder/',
    })
    mocks.prisma.location.findUnique.mockResolvedValue({
      id: 'loc-b1',
      type: 'DAYCARE_BOARDING',
      latitude: 37.774929,
      longitude: -122.419416,
    })
    mocks.prisma.location.update.mockResolvedValue({
      id: 'loc-b1',
      type: 'DAYCARE_BOARDING',
      reviews: [],
    })

    await handler(createMockEvent())

    const updateArgs = mocks.prisma.location.update.mock.calls[0][0]
    expect(updateArgs.data).toMatchObject({
      boardingSetupType: 'HOME_BOARDING',
      boardingServiceType: 'BOTH',
      boardingCageFree: true,
      boardingOvernightStaff: false,
      instagramHandle: 'cozyboarder',
    })
    expect(updateArgs.data.latitude).not.toBe(37.774929)
    expect(updateArgs.data.longitude).not.toBe(-122.419416)
  })

  it('clears all boarding fields when changing type away from DAYCARE_BOARDING', async () => {
    mocks.readBody.mockResolvedValue({ type: 'GROOMER' })
    mocks.prisma.location.findUnique.mockResolvedValue({
      id: 'loc-b2',
      type: 'DAYCARE_BOARDING',
    })
    mocks.prisma.location.update.mockResolvedValue({
      id: 'loc-b2',
      type: 'GROOMER',
      reviews: [],
    })

    await handler(createMockEvent())

    expect(mocks.prisma.location.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          type: 'GROOMER',
          boardingSetupType: null,
          boardingServiceType: null,
          boardingCageFree: null,
          boardingOvernightStaff: null,
        },
      })
    )
  })

  it('rejects invalid boarding enum values and invalid Instagram handles on PATCH', async () => {
    mocks.readBody.mockResolvedValue({ boardingSetupType: 'KENNEL' })
    await expectStatus(400, 'Invalid boarding setup type')

    mocks.readBody.mockResolvedValue({ boardingServiceType: 'HOURLY' })
    await expectStatus(400, 'Invalid boarding service type')

    mocks.readBody.mockResolvedValue({ instagramHandle: 'https://evil.com/user' })
    await expectStatus(400, 'Invalid Instagram handle or URL')
  })

  it('updates walking attributes on a WALKING_STRETCH location', async () => {
    mocks.readBody.mockResolvedValue({
      sidewalkLowTraffic: true,
      shadedWellLit: null,
      bestTimeOfDay: 'EVENING',
    })
    mocks.prisma.location.findUnique.mockResolvedValue({
      id: 'walk-1',
      type: 'WALKING_STRETCH',
    })
    mocks.prisma.location.update.mockResolvedValue({
      id: 'walk-1',
      type: 'WALKING_STRETCH',
      sidewalkLowTraffic: true,
      shadedWellLit: null,
      bestTimeOfDay: 'EVENING',
      reviews: [],
    })

    const result = await handler(createMockEvent())

    expect(mocks.prisma.location.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'loc-1' },
        data: {
          sidewalkLowTraffic: true,
          shadedWellLit: null,
          bestTimeOfDay: 'EVENING',
        },
      })
    )
    expect(result).toMatchObject({ id: 'walk-1', bestTimeOfDay: 'EVENING' })
  })

  it('clears walking attributes when switching away from WALKING_STRETCH or updating a non-walking place', async () => {
    mocks.readBody.mockResolvedValue({
      type: 'PARK',
      sidewalkLowTraffic: true,
    })
    mocks.prisma.location.findUnique.mockResolvedValue({
      id: 'walk-1',
      type: 'WALKING_STRETCH',
    })
    mocks.prisma.location.update.mockResolvedValue({
      id: 'walk-1',
      type: 'PARK',
      reviews: [],
    })

    await handler(createMockEvent())

    expect(mocks.prisma.location.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          type: 'PARK',
          sidewalkLowTraffic: null,
          shadedWellLit: null,
          bestTimeOfDay: null,
        },
      })
    )
  })

  it('returns 400 for an invalid bestTimeOfDay', async () => {
    mocks.readBody.mockResolvedValue({ bestTimeOfDay: 'NOON' })

    await expectStatus(400, 'Invalid bestTimeOfDay')
  })
})
