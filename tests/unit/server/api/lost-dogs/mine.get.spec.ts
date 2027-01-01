import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockLostDogPost } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/mine.get')).default

const owner = { id: 'owner-1', clerkUserId: 'clerk_owner' }

describe('GET /api/lost-dogs/mine', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue(owner)
  })

  it('requires authentication', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
  })

  it("returns all of the owner's posts with their phone number and state", async () => {
    mocks.prisma.lostDogPost.findMany.mockResolvedValue([
      createMockLostDogPost({ id: 'a' }),
      createMockLostDogPost({ id: 'b', status: 'FOUND', foundAt: new Date() }),
      createMockLostDogPost({ id: 'c', expiresAt: new Date(Date.now() - 1000), showPhone: false }),
    ])

    const result = await handler(createMockEvent())

    expect(mocks.prisma.lostDogPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ownerId: 'owner-1' } })
    )
    expect(result.map((post: { state: string }) => post.state)).toEqual([
      'ACTIVE',
      'FOUND',
      'EXPIRED',
    ])
    expect(
      result.every((post: { contactPhone: string }) => post.contactPhone === '+15551234567')
    ).toBe(true)
    expect(result[2].showPhone).toBe(false)
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Cache-Control',
      'private, no-store'
    )
  })
})
