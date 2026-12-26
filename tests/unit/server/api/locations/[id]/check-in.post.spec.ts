import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setupServerMocks, createMockEvent } from '../../../../../helpers/server'

const mocks = setupServerMocks()

const handler = (await import('#server/api/locations/[id]/check-in.post')).default

describe('POST /api/locations/[id]/check-in', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation((opts: { statusCode: number; message: string }) => {
      const err = new Error(opts.message) as Error & { statusCode: number }
      err.statusCode = opts.statusCode
      return err
    })
    mocks.requireAuth.mockResolvedValue('clerk_1')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'user-1', clerkUserId: 'clerk_1' })
    mocks.getRouterParam.mockReturnValue('loc-1')
    mocks.prisma.location.findUnique.mockResolvedValue({ id: 'loc-1' })
  })

  it('rejects signed-out users with 401', async () => {
    mocks.requireAuth.mockRejectedValue(
      mocks.createError({ statusCode: 401, message: 'Unauthorized' })
    )

    await expect(handler(createMockEvent())).rejects.toThrow('Unauthorized')
    expect(mocks.prisma.placeCheckIn.upsert).not.toHaveBeenCalled()
  })

  it('returns 400 when status is invalid', async () => {
    mocks.readBody.mockResolvedValue({ status: 'UNKNOWN' })

    await expect(handler(createMockEvent())).rejects.toThrow(
      'status must be CONFIRMED or TURNED_AWAY'
    )
    expect(mocks.createError).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }))
  })

  it('returns 400 when TURNED_AWAY is missing a valid reason', async () => {
    mocks.readBody.mockResolvedValue({ status: 'TURNED_AWAY' })

    await expect(handler(createMockEvent())).rejects.toThrow(
      'A valid reason is required when reporting turned away'
    )

    mocks.readBody.mockResolvedValue({ status: 'TURNED_AWAY', reason: 'BAD_REASON' })
    await expect(handler(createMockEvent())).rejects.toThrow(
      'A valid reason is required when reporting turned away'
    )
  })

  it('returns 404 when location does not exist', async () => {
    mocks.readBody.mockResolvedValue({ status: 'CONFIRMED' })
    mocks.prisma.location.findUnique.mockResolvedValue(null)

    await expect(handler(createMockEvent())).rejects.toThrow('Location not found')
    expect(mocks.createError).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }))
  })

  it('upserts CONFIRMED and clears any reason', async () => {
    const now = new Date('2026-12-26T12:00:00.000Z')
    mocks.readBody.mockResolvedValue({ status: 'CONFIRMED', reason: 'NO_DOGS_ANYMORE' })
    mocks.prisma.placeCheckIn.upsert.mockResolvedValue({
      status: 'CONFIRMED',
      reason: null,
      updatedAt: now,
      userId: 'user-1',
    })
    mocks.prisma.placeCheckIn.findMany.mockResolvedValue([
      { status: 'CONFIRMED', reason: null, updatedAt: now, userId: 'user-1' },
    ])

    const res = await handler(createMockEvent())

    expect(mocks.prisma.placeCheckIn.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { locationId_userId: { locationId: 'loc-1', userId: 'user-1' } },
        create: { locationId: 'loc-1', userId: 'user-1', status: 'CONFIRMED', reason: null },
        update: { status: 'CONFIRMED', reason: null },
      })
    )
    expect(res.checkIn).toEqual({
      status: 'CONFIRMED',
      reason: null,
      updatedAt: now.toISOString(),
    })
    expect(res.freshness.confirmedCount).toBe(1)
    expect(res.freshness.userCheckIn?.status).toBe('CONFIRMED')
  })

  it('upserts TURNED_AWAY with valid reason and handles P2002 race via fallback update', async () => {
    const now = new Date('2026-12-26T12:00:00.000Z')
    mocks.readBody.mockResolvedValue({
      status: 'TURNED_AWAY',
      reason: 'DAY_TIME_RESTRICTION',
    })
    mocks.prisma.placeCheckIn.upsert.mockRejectedValue({ code: 'P2002' })
    mocks.prisma.placeCheckIn.update.mockResolvedValue({
      status: 'TURNED_AWAY',
      reason: 'DAY_TIME_RESTRICTION',
      updatedAt: now,
      userId: 'user-1',
    })
    mocks.prisma.placeCheckIn.findMany.mockResolvedValue([
      { status: 'TURNED_AWAY', reason: 'DAY_TIME_RESTRICTION', updatedAt: now, userId: 'user-1' },
    ])

    const res = await handler(createMockEvent())

    expect(mocks.prisma.placeCheckIn.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { locationId_userId: { locationId: 'loc-1', userId: 'user-1' } },
        data: { status: 'TURNED_AWAY', reason: 'DAY_TIME_RESTRICTION' },
      })
    )
    expect(res.freshness.recentTurnedAwayCount).toBe(1)
    expect(res.freshness.latestTurnedAwayReason).toBe('DAY_TIME_RESTRICTION')
  })
})
