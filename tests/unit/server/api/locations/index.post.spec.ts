import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent } from '../../../../helpers/server'

const mocks = setupServerMocks()

const handler = (await import('#server/api/locations/index.post')).default

describe('POST /api/locations', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation((opts: { statusCode: number; message: string }) => {
      const err = new Error(opts.message) as Error & { statusCode: number }
      err.statusCode = opts.statusCode
      return err
    })
  })

  it('throws when unauthenticated', async () => {
    mocks.requireAuth.mockRejectedValue(new Error('Unauthorized'))

    await expect(handler(createMockEvent())).rejects.toThrow('Unauthorized')
  })

  it('creates the database user on first contact instead of returning 404', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue(null)
    mocks.prisma.user.upsert.mockResolvedValue({ id: 'user-1', clerkUserId: 'clerk_123' })
    mocks.readBody.mockResolvedValue({ name: 'Park' })

    await expect(handler(createMockEvent())).rejects.toThrow('Missing required fields')
    expect(mocks.prisma.user.upsert).toHaveBeenCalledWith({
      where: { clerkUserId: 'clerk_123' },
      update: {},
      create: { clerkUserId: 'clerk_123' },
    })
  })

  it('throws 400 when required fields missing', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1', clerkUserId: 'clerk_123' })
    mocks.readBody.mockResolvedValue({ name: 'Park' }) // missing type, address, lat, lng

    await expect(handler(createMockEvent())).rejects.toThrow('Missing required fields')
    expect(mocks.createError).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'Missing required fields',
    })
  })

  it('creates location with correct data and createdById', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1', clerkUserId: 'clerk_123' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    const body = {
      googlePlaceId: 'google-place-123',
      name: 'Dog Park',
      type: 'PARK',
      address: '123 Main St',
      latitude: '40.7128',
      longitude: '-74.006',
      description: 'A great park',
      website: null,
      phone: null,
      hours: null,
      leashRequired: true,
      breedRestrictions: false,
      offLeashArea: true,
    }
    mocks.readBody.mockResolvedValue(body)
    const created = { id: 'loc-1', ...body }
    mocks.prisma.location.create.mockResolvedValue(created)

    const result = await handler(createMockEvent())

    expect(mocks.prisma.location.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          googlePlaceId: 'google-place-123',
          name: 'Dog Park',
          type: 'PARK',
          address: '123 Main St',
          createdById: 'user-1',
        }),
      })
    )
    expect(result).toMatchObject(created)
  })

  it('parses latitude and longitude as floats', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    mocks.readBody.mockResolvedValue({
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '40.7128',
      longitude: '-74.006',
    })
    mocks.prisma.location.create.mockResolvedValue({})

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.latitude).toBe(40.7128)
    expect(createData.longitude).toBe(-74.006)
  })

  it('stringifies amenities array to JSON', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    mocks.readBody.mockResolvedValue({
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '0',
      longitude: '0',
      amenities: ['water', 'shade'],
    })
    mocks.prisma.location.create.mockResolvedValue({})

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.amenities).toBe(JSON.stringify(['water', 'shade']))
  })

  it('sets amenities to null when not provided', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    mocks.readBody.mockResolvedValue({
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '0',
      longitude: '0',
    })
    mocks.prisma.location.create.mockResolvedValue({})

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.amenities).toBeNull()
  })

  it('returns the created location', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    mocks.readBody.mockResolvedValue({
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '0',
      longitude: '0',
    })
    const created = { id: 'loc-1', name: 'Park' }
    mocks.prisma.location.create.mockResolvedValue(created)

    const result = await handler(createMockEvent())

    expect(result).toMatchObject(created)
  })

  it('returns an existing location when the googlePlaceId already exists', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      googlePlaceId: 'google-place-123',
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '0',
      longitude: '0',
    })

    const existingLocation = { id: 'loc-existing', googlePlaceId: 'google-place-123', name: 'Park' }
    mocks.prisma.location.findUnique.mockResolvedValue(existingLocation)

    const result = await handler(createMockEvent())

    expect(mocks.prisma.location.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { googlePlaceId: 'google-place-123' },
      })
    )
    expect(mocks.prisma.location.create).not.toHaveBeenCalled()
    expect(result).toMatchObject(existingLocation)
  })

  it('does not try to deduplicate when googlePlaceId is blank', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      googlePlaceId: '   ',
      name: 'Park',
      type: 'PARK',
      address: '123 St',
      latitude: '0',
      longitude: '0',
    })
    mocks.prisma.location.create.mockResolvedValue({ id: 'loc-1' })

    await handler(createMockEvent())

    expect(mocks.prisma.location.findUnique).not.toHaveBeenCalled()

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.googlePlaceId).toBeUndefined()
  })

  it('rejects an invalid location type with 400', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: 'Invalid',
      type: 'NOT_A_TYPE',
      address: '123 St',
      latitude: 40.7,
      longitude: -74.0,
    })

    await expect(handler(createMockEvent())).rejects.toThrow('Invalid location type')
  })

  it('creates a DAYCARE_BOARDING facility with boarding facts and normalized Instagram handle', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)
    mocks.readBody.mockResolvedValue({
      googlePlaceId: 'gp-boarding-1',
      name: 'Happy Paws Boarding',
      type: 'DAYCARE_BOARDING',
      address: '456 Oak Ave',
      latitude: 37.774929,
      longitude: -122.419416,
      website: 'https://happypaws.example.com',
      instagramHandle: 'https://www.instagram.com/HappyPawsBoarding/',
      boardingSetupType: 'FACILITY',
      boardingServiceType: 'BOTH',
      boardingCageFree: true,
      boardingOvernightStaff: true,
    })
    mocks.prisma.location.create.mockResolvedValue({ id: 'loc-boarding-1' })

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.googlePlaceId).toBe('gp-boarding-1')
    expect(createData.latitude).toBe(37.774929)
    expect(createData.longitude).toBe(-122.419416)
    expect(createData.instagramHandle).toBe('happypawsboarding')
    expect(createData.boardingSetupType).toBe('FACILITY')
    expect(createData.boardingServiceType).toBe('BOTH')
    expect(createData.boardingCageFree).toBe(true)
    expect(createData.boardingOvernightStaff).toBe(true)
  })

  it('creates a HOME_BOARDING listing without googlePlaceId and coarsens coordinates server-side', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      googlePlaceId: 'should-be-dropped',
      name: 'Cozy Home Boarding',
      type: 'DAYCARE_BOARDING',
      address: 'Northside',
      latitude: 37.774929,
      longitude: -122.419416,
      instagramHandle: '@cozyhomepaws',
      boardingSetupType: 'HOME_BOARDING',
      boardingServiceType: 'OVERNIGHT_BOARDING',
      boardingCageFree: true,
      boardingOvernightStaff: false,
    })
    mocks.prisma.location.create.mockResolvedValue({ id: 'loc-home-1' })

    await handler(createMockEvent())

    expect(mocks.prisma.location.findUnique).not.toHaveBeenCalled()
    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.googlePlaceId).toBeUndefined()
    expect(createData.latitude).not.toBe(37.774929)
    expect(createData.longitude).not.toBe(-122.419416)
    expect(Math.abs(createData.latitude - 37.774929)).toBeLessThanOrEqual(0.01)
    expect(createData.instagramHandle).toBe('cozyhomepaws')
    expect(createData.boardingSetupType).toBe('HOME_BOARDING')
  })

  it('strips boarding fields when type is not DAYCARE_BOARDING', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: 'Corner Cafe',
      type: 'CAFE',
      address: '789 Main St',
      latitude: 40.7128,
      longitude: -74.006,
      boardingSetupType: 'FACILITY',
      boardingServiceType: 'BOTH',
      boardingCageFree: true,
      boardingOvernightStaff: true,
    })
    mocks.prisma.location.create.mockResolvedValue({ id: 'loc-cafe-1' })

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.boardingSetupType).toBeNull()
    expect(createData.boardingServiceType).toBeNull()
    expect(createData.boardingCageFree).toBeNull()
    expect(createData.boardingOvernightStaff).toBeNull()
  })

  it('rejects invalid boarding enums and unsafe URLs', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })

    mocks.readBody.mockResolvedValue({
      name: 'Bad Setup',
      type: 'DAYCARE_BOARDING',
      address: '123 St',
      latitude: 40.7,
      longitude: -74.0,
      boardingSetupType: 'INVALID',
    })
    await expect(handler(createMockEvent())).rejects.toThrow('Invalid boarding setup type')

    mocks.readBody.mockResolvedValue({
      name: 'Bad Service',
      type: 'DAYCARE_BOARDING',
      address: '123 St',
      latitude: 40.7,
      longitude: -74.0,
      boardingServiceType: 'WEEKLY',
    })
    await expect(handler(createMockEvent())).rejects.toThrow('Invalid boarding service type')

    mocks.readBody.mockResolvedValue({
      name: 'Bad Website',
      type: 'DAYCARE_BOARDING',
      address: '123 St',
      latitude: 40.7,
      longitude: -74.0,
      website: 'javascript:alert(1)',
    })
    await expect(handler(createMockEvent())).rejects.toThrow('Invalid website URL')

    mocks.readBody.mockResolvedValue({
      name: 'Bad Instagram',
      type: 'DAYCARE_BOARDING',
      address: '123 St',
      latitude: 40.7,
      longitude: -74.0,
      instagramHandle: 'https://evil.example/paws',
    })
    await expect(handler(createMockEvent())).rejects.toThrow('Invalid Instagram handle or URL')
  })

  it('creates a WALKING_STRETCH without googlePlaceId and persists walking attributes', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: '  Quiet shaded loop  ',
      type: 'WALKING_STRETCH',
      address: '  Elm St & River Path  ',
      latitude: 48.8566,
      longitude: 2.3522,
      description: '  Calm residential lane with benches  ',
      sidewalkLowTraffic: true,
      shadedWellLit: false,
      bestTimeOfDay: 'EARLY_MORNING',
    })
    const created = { id: 'walk-1', type: 'WALKING_STRETCH' }
    mocks.prisma.location.create.mockResolvedValue(created)

    const result = await handler(createMockEvent())

    expect(mocks.prisma.location.findUnique).not.toHaveBeenCalled()
    expect(mocks.prisma.location.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          googlePlaceId: undefined,
          name: 'Quiet shaded loop',
          type: 'WALKING_STRETCH',
          address: 'Elm St & River Path',
          description: 'Calm residential lane with benches',
          latitude: 48.8566,
          longitude: 2.3522,
          sidewalkLowTraffic: true,
          shadedWellLit: false,
          bestTimeOfDay: 'EARLY_MORNING',
          createdById: 'user-1',
        }),
      })
    )
    expect(result).toEqual({ ...created, averageRating: 0 })
  })

  it('rejects invalid bestTimeOfDay on WALKING_STRETCH', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: 'Quiet loop',
      type: 'WALKING_STRETCH',
      address: 'Elm St',
      latitude: 48.8566,
      longitude: 2.3522,
      bestTimeOfDay: 'MIDNIGHT',
    })

    await expect(handler(createMockEvent())).rejects.toThrow('Invalid bestTimeOfDay')
    expect(mocks.prisma.location.create).not.toHaveBeenCalled()
  })

  it('strips walking attributes when creating a non-WALKING_STRETCH location', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: 'Corner Cafe',
      type: 'CAFE',
      address: '10 Main St',
      latitude: 40.7128,
      longitude: -74.006,
      sidewalkLowTraffic: true,
      shadedWellLit: true,
      bestTimeOfDay: 'MORNING_INVALID',
    })
    mocks.prisma.location.create.mockResolvedValue({ id: 'cafe-1' })

    await handler(createMockEvent())

    const createData = mocks.prisma.location.create.mock.calls[0][0].data
    expect(createData.sidewalkLowTraffic).toBeNull()
    expect(createData.shadedWellLit).toBeNull()
    expect(createData.bestTimeOfDay).toBeNull()
  })

  it('rejects out-of-range coordinates', async () => {
    mocks.requireAuth.mockResolvedValue('clerk_123')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1' })
    mocks.readBody.mockResolvedValue({
      name: 'Bad pin',
      type: 'WALKING_STRETCH',
      address: 'Somewhere',
      latitude: 95,
      longitude: 0,
    })

    await expect(handler(createMockEvent())).rejects.toThrow('Invalid coordinates')
    expect(mocks.prisma.location.create).not.toHaveBeenCalled()
  })
})
