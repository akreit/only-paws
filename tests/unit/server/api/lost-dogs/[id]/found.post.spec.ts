import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../../helpers/server'
import { createMockLostDogPost } from '../../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/[id]/found.post')).default

describe('POST /api/lost-dogs/[id]/found', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'owner-1', clerkUserId: 'clerk_owner' })
    mocks.getRouterParam.mockReturnValue('lost-1')
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost())
    mocks.prisma.$queryRaw.mockResolvedValue([])
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.prisma) => unknown) =>
      fn(mocks.prisma)
    )
    mocks.prisma.lostDogPost.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => createMockLostDogPost(data)
    )
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
  })

  it('returns 403 for non-owners and 404 for unknown posts', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'intruder', clerkUserId: 'clerk_owner' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('marks the post found with a timestamp', async () => {
    const result = await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.update.mock.calls[0][0]
    expect(data.status).toBe('FOUND')
    expect(data.foundAt).toBeInstanceOf(Date)
    expect(result.state).toBe('FOUND')
    // Under the same owner lock as create/renew
    expect(mocks.prisma.$queryRaw).toHaveBeenCalled()
  })

  it('is a no-op for posts that are already found', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(
      createMockLostDogPost({ status: 'FOUND', foundAt: new Date() })
    )
    await expect(handler(createMockEvent())).resolves.toMatchObject({ state: 'FOUND' })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })

  it('still marks found when a concurrent renew reopened the post meanwhile', async () => {
    mocks.prisma.lostDogPost.findUnique
      .mockResolvedValueOnce(createMockLostDogPost({ status: 'FOUND', foundAt: new Date() }))
      .mockResolvedValueOnce(createMockLostDogPost())

    await expect(handler(createMockEvent())).resolves.toMatchObject({ state: 'FOUND' })
    expect(mocks.prisma.lostDogPost.update.mock.calls[0][0].data.status).toBe('FOUND')
  })

  it('returns 404 when the post was deleted meanwhile', async () => {
    mocks.prisma.lostDogPost.findUnique
      .mockResolvedValueOnce(createMockLostDogPost())
      .mockResolvedValueOnce(null)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })
})
