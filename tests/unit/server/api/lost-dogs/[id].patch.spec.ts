import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockLostDogPost } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/[id].patch')).default

describe('PATCH /api/lost-dogs/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'owner-1', clerkUserId: 'clerk_owner' })
    mocks.getRouterParam.mockReturnValue('lost-1')
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost())
    mocks.prisma.lostDogPost.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => createMockLostDogPost(data)
    )
    mocks.readBody.mockResolvedValue({ description: 'Blue collar now', showPhone: false })
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
  })

  it('returns 404 for unknown posts', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('returns 403 for non-owners', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'intruder', clerkUserId: 'clerk_owner' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })

  it('updates only the provided fields', async () => {
    const result = await handler(createMockEvent())

    expect(mocks.prisma.lostDogPost.update).toHaveBeenCalledWith({
      where: { id: 'lost-1' },
      data: { description: 'Blue collar now', showPhone: false },
    })
    // Owner response keeps the phone so it can be edited again
    expect(result).toMatchObject({ showPhone: false, contactPhone: '+15551234567' })
  })

  it('updates the pin together with its area label', async () => {
    mocks.readBody.mockResolvedValue({ latitude: 1.5, longitude: 2.5, areaLabel: 'Old Town' })
    await handler(createMockEvent())

    expect(mocks.prisma.lostDogPost.update.mock.calls[0][0].data).toEqual({
      latitude: 1.5,
      longitude: 2.5,
      areaLabel: 'Old Town',
    })
  })

  it('rejects a street address as the area label (400)', async () => {
    mocks.readBody.mockResolvedValue({
      latitude: 1.5,
      longitude: 2.5,
      areaLabel: 'Hauptstraße 5, Mitte, Berlin',
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining('street address'),
    })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })

  it('accepts a resubmitted coordinates fallback label when editing', async () => {
    mocks.readBody.mockResolvedValue({
      latitude: 12.34567,
      longitude: -1.23456,
      areaLabel: 'the pinned area (12.346, -1.235)',
    })
    await handler(createMockEvent())

    expect(mocks.prisma.lostDogPost.update.mock.calls[0][0].data.areaLabel).toBe(
      'the pinned area (12.346, -1.235)'
    )
  })

  it('cannot change status or expiry', async () => {
    mocks.readBody.mockResolvedValue({ status: 'LOST', expiresAt: '2099-01-01' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 400,
      message: 'No changes provided',
    })
  })

  it.each([
    [{ photoUrls: [] }],
    [{ description: 'z'.repeat(281) }],
    [{ contactPhone: '0555 123 456' }],
  ])('validates edits (%o)', async (body) => {
    mocks.readBody.mockResolvedValue(body)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })
})
