import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockLostDogPost } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/index.get')).default

describe('GET /api/lost-dogs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.getQuery.mockReturnValue({})
    mocks.prisma.lostDogPost.findMany.mockResolvedValue([createMockLostDogPost()])
  })

  it('is public: works without auth and only queries active posts', async () => {
    const result = await handler(createMockEvent())

    expect(mocks.requireAuth).not.toHaveBeenCalled()
    const { where } = mocks.prisma.lostDogPost.findMany.mock.calls[0][0]
    expect(where.status).toBe('LOST')
    expect(where.expiresAt.gt).toBeInstanceOf(Date)
    expect(where.latitude).toBeUndefined()
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 'lost-1', state: 'ACTIVE' })
  })

  it('lets the CDN cache briefly without serving stale pins', async () => {
    await handler(createMockEvent())

    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Cache-Control',
      'public, max-age=0, s-maxage=10'
    )
  })

  it('never includes the contact phone, even for active posts showing it', async () => {
    const result = await handler(createMockEvent())

    expect(result[0].contactPhone).toBeNull()
    expect(JSON.stringify(result)).not.toContain('5551234567')
    expect(result[0]).not.toHaveProperty('showPhone')
    expect(result[0]).not.toHaveProperty('ownerId')
  })

  it('filters by the visible bounds', async () => {
    mocks.getQuery.mockReturnValue({ north: '53', south: '52', east: '14', west: '13' })
    await handler(createMockEvent())

    const { where } = mocks.prisma.lostDogPost.findMany.mock.calls[0][0]
    expect(where.latitude).toEqual({ gte: 52, lte: 53 })
    expect(where.longitude).toEqual({ gte: 13, lte: 14 })
  })

  it('handles viewports that cross the antimeridian', async () => {
    mocks.getQuery.mockReturnValue({ north: '10', south: '-10', east: '-170', west: '170' })
    await handler(createMockEvent())

    const { where } = mocks.prisma.lostDogPost.findMany.mock.calls[0][0]
    expect(where.longitude).toBeUndefined()
    expect(where.OR).toEqual([{ longitude: { gte: 170 } }, { longitude: { lte: -170 } }])
  })

  it('ignores incomplete or invalid bounds', async () => {
    mocks.getQuery.mockReturnValue({ north: '53', south: 'abc', east: '14', west: '13' })
    await handler(createMockEvent())

    expect(mocks.prisma.lostDogPost.findMany.mock.calls[0][0].where.latitude).toBeUndefined()
  })

  it('rejects inverted latitude bounds with 400', async () => {
    mocks.getQuery.mockReturnValue({ north: '10', south: '20', east: '14', west: '13' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })
})
