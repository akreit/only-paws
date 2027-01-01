import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockLostDogPost } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/[id].get')).default

const PHONE_DIGITS = '5551234567'

describe('GET /api/lost-dogs/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.getRouterParam.mockReturnValue('lost-1')
    mocks.getOptionalAuth.mockReturnValue(null)
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost())
  })

  it('loads for anonymous visitors with call details while active', async () => {
    const result = await handler(createMockEvent())

    expect(mocks.requireAuth).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      id: 'lost-1',
      state: 'ACTIVE',
      contactPhone: '+15551234567',
      offerWhatsApp: true,
      isOwner: false,
    })
    expect(result).not.toHaveProperty('ownerId')
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Cache-Control',
      'private, no-store'
    )
  })

  it('returns 404 for unknown posts', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('returns 400 without an id', async () => {
    mocks.getRouterParam.mockReturnValue('  ')
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it.each([
    ['found', { status: 'FOUND', foundAt: new Date() }, 'FOUND'],
    ['expired', { expiresAt: new Date(Date.now() - 1000) }, 'EXPIRED'],
    ['showPhone=false', { showPhone: false }, 'ACTIVE'],
  ])('keeps the phone out of the payload when %s', async (_label, overrides, state) => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost(overrides))

    const result = await handler(createMockEvent())

    expect(result.state).toBe(state)
    expect(result.contactPhone).toBeNull()
    expect(result.offerWhatsApp).toBe(false)
    expect(JSON.stringify(result)).not.toContain(PHONE_DIGITS)
  })

  it('still redacts the phone for the owner when not active', async () => {
    mocks.getOptionalAuth.mockReturnValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'owner-1', clerkUserId: 'clerk_owner' })
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(
      createMockLostDogPost({ status: 'FOUND', foundAt: new Date() })
    )

    const result = await handler(createMockEvent())

    expect(result.isOwner).toBe(true)
    expect(result.contactPhone).toBeNull()
  })

  it('computes expiry at read time (no stored EXPIRED status)', async () => {
    const expiresAt = new Date(Date.now() + 60_000)
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost({ expiresAt }))
    expect((await handler(createMockEvent())).state).toBe('ACTIVE')

    vi.useFakeTimers()
    vi.setSystemTime(new Date(expiresAt.getTime() + 1))
    try {
      expect((await handler(createMockEvent())).state).toBe('EXPIRED')
    } finally {
      vi.useRealTimers()
    }
  })

  it('flags other signed-in users as not the owner', async () => {
    mocks.getOptionalAuth.mockReturnValue('clerk_other')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'other', clerkUserId: 'clerk_other' })

    expect((await handler(createMockEvent())).isOwner).toBe(false)
  })
})
