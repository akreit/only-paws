import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../../helpers/server'
import { createMockLostDogPost } from '../../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/[id]/renew.post')).default

const DAY_MS = 24 * 60 * 60 * 1000
const expired = () => createMockLostDogPost({ expiresAt: new Date(Date.now() - DAY_MS) })

describe('POST /api/lost-dogs/[id]/renew', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'owner-1', clerkUserId: 'clerk_owner' })
    mocks.getRouterParam.mockReturnValue('lost-1')
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(expired())
    mocks.prisma.lostDogPost.count.mockResolvedValue(0)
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

  it('returns 403 for non-owners', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'intruder', clerkUserId: 'clerk_owner' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })

  it('returns 404 for unknown posts', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('brings an expired post back for 30 days and restores the phone', async () => {
    const before = Date.now()
    const result = await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.update.mock.calls[0][0]
    expect(data.status).toBe('LOST')
    expect(data.foundAt).toBeNull()
    expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * DAY_MS - 1000)
    expect(result).toMatchObject({ state: 'ACTIVE', contactPhone: '+15551234567' })
    expect(mocks.prisma.$queryRaw).toHaveBeenCalled()
  })

  it('can be repeated: renewing again pushes the expiry out again', async () => {
    const first = await handler(createMockEvent())
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(
      createMockLostDogPost({ expiresAt: new Date(first.expiresAt) })
    )

    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 5 * DAY_MS)
    try {
      const second = await handler(createMockEvent())
      expect(new Date(second.expiresAt).getTime()).toBeGreaterThan(
        new Date(first.expiresAt).getTime()
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('enforces the 2-active limit when reactivating an expired post (409)', async () => {
    mocks.prisma.lostDogPost.count.mockResolvedValue(2)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
  })

  it('enforces the limit when reopening a found post', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(
      createMockLostDogPost({ status: 'FOUND', foundAt: new Date() })
    )
    mocks.prisma.lostDogPost.count.mockResolvedValue(2)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
  })

  it('does not count against the limit when the post is already active', async () => {
    mocks.prisma.lostDogPost.findUnique.mockResolvedValue(createMockLostDogPost())
    mocks.prisma.lostDogPost.count.mockResolvedValue(2)

    await expect(handler(createMockEvent())).resolves.toMatchObject({ state: 'ACTIVE' })
    expect(mocks.prisma.lostDogPost.count).not.toHaveBeenCalled()
    // Still takes the owner lock so found/create/expiry cannot slip in unnoticed
    expect(mocks.prisma.$queryRaw).toHaveBeenCalled()
  })

  describe('concurrent changes before the transaction', () => {
    type Post = ReturnType<typeof createMockLostDogPost>
    // Tiny in-memory table so reads, counts and writes see what other requests did
    let posts: Post[]

    const byId = (id: string) => posts.find((post) => post.id === id)
    const interleave = (change: () => void) =>
      mocks.prisma.$transaction.mockImplementationOnce(
        async (fn: (tx: typeof mocks.prisma) => unknown) => {
          change()
          return fn(mocks.prisma)
        }
      )

    beforeEach(() => {
      posts = [createMockLostDogPost({ id: 'lost-0' }), createMockLostDogPost()]
      mocks.prisma.lostDogPost.findUnique.mockImplementation(
        async ({ where }: { where: { id: string } }) => byId(where.id) ?? null
      )
      mocks.prisma.lostDogPost.count.mockImplementation(
        async ({
          where,
        }: {
          where: { ownerId: string; status: string; expiresAt: { gt: Date } }
        }) =>
          posts.filter(
            (post) =>
              post.ownerId === where.ownerId &&
              post.status === where.status &&
              post.expiresAt.getTime() > where.expiresAt.gt.getTime()
          ).length
      )
      mocks.prisma.lostDogPost.update.mockImplementation(
        async ({ where, data }: { where: { id: string }; data: Partial<Post> }) =>
          Object.assign(byId(where.id)!, data)
      )
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('rejects when the post was marked found and another created meanwhile (409)', async () => {
      interleave(() => {
        Object.assign(byId('lost-1')!, { status: 'FOUND', foundAt: new Date() })
        posts.push(createMockLostDogPost({ id: 'lost-2' }))
      })

      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
      expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
      expect(byId('lost-1')!.status).toBe('FOUND')
    })

    it('rejects when the post expired while waiting and another was created (409)', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      Object.assign(byId('lost-1')!, { expiresAt: new Date(Date.now() + 60_000) })
      interleave(() => {
        vi.setSystemTime(Date.now() + 2 * 60_000)
        posts.push(createMockLostDogPost({ id: 'lost-2' }))
      })

      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
      expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
    })

    it('returns 404 when the post was deleted meanwhile', async () => {
      interleave(() => {
        posts = posts.filter((post) => post.id !== 'lost-1')
      })

      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
      expect(mocks.prisma.lostDogPost.update).not.toHaveBeenCalled()
    })
  })
})
