import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setupServerMocks, createMockEvent } from '../../../../../helpers/server'

const mocks = setupServerMocks()

const handler = (await import('#server/api/locations/[id]/check-in.delete')).default

describe('DELETE /api/locations/[id]/check-in', () => {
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
    expect(mocks.prisma.placeCheckIn.deleteMany).not.toHaveBeenCalled()
  })

  it('returns 404 when location does not exist', async () => {
    mocks.prisma.location.findUnique.mockResolvedValue(null)

    await expect(handler(createMockEvent())).rejects.toThrow('Location not found')
  })

  it('deletes the current user check-in atomically and returns updated freshness', async () => {
    mocks.prisma.placeCheckIn.deleteMany.mockResolvedValue({ count: 1 })
    mocks.prisma.placeCheckIn.findMany.mockResolvedValue([])

    const res = await handler(createMockEvent())

    expect(mocks.prisma.placeCheckIn.deleteMany).toHaveBeenCalledWith({
      where: { locationId: 'loc-1', userId: 'user-1' },
    })
    expect(res.deleted).toBe(true)
    expect(res.freshness.userCheckIn).toBeNull()
    expect(res.freshness.confirmedCount).toBe(0)
  })

  it('is idempotent when the user has no active check-in', async () => {
    mocks.prisma.placeCheckIn.deleteMany.mockResolvedValue({ count: 0 })
    mocks.prisma.placeCheckIn.findMany.mockResolvedValue([])

    const res = await handler(createMockEvent())

    expect(res.deleted).toBe(false)
  })
})
