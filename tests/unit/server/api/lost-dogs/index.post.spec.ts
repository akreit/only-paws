import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockLostDogPost } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/lost-dogs/index.post')).default

const owner = { id: 'owner-1', clerkUserId: 'clerk_owner' }
const photo = 'https://res.cloudinary.com/demo/image/upload/v1/biscuit.jpg'

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    dogName: '  Biscuit ',
    photoUrls: [photo],
    latitude: 52.52,
    longitude: 13.405,
    areaLabel: 'Kreuzberg, Berlin',
    lastSeenAt: new Date(Date.now() - 60_000).toISOString(),
    description: 'Red collar',
    contactPhone: '+1 (555) 123-4567',
    showPhone: true,
    offerWhatsApp: false,
    ...overrides,
  }
}

describe('POST /api/lost-dogs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue(owner)
    mocks.readBody.mockResolvedValue(validBody())
    mocks.prisma.$queryRaw.mockResolvedValue([{ id: 'owner-1' }])
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.prisma) => unknown) =>
      fn(mocks.prisma)
    )
    mocks.prisma.lostDogPost.count.mockResolvedValue(0)
    mocks.prisma.lostDogPost.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => createMockLostDogPost({ ...data })
    )
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
    expect(mocks.prisma.lostDogPost.create).not.toHaveBeenCalled()
  })

  it('creates an active post expiring in 30 days with a normalized phone', async () => {
    const before = Date.now()
    const result = await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.create.mock.calls[0][0]
    expect(data).toMatchObject({
      ownerId: 'owner-1',
      dogName: 'Biscuit',
      contactPhone: '+15551234567',
      status: 'LOST',
      showPhone: true,
      offerWhatsApp: false,
      areaLabel: 'Kreuzberg, Berlin',
    })
    const expires = (data.expiresAt as Date).getTime() - before
    expect(expires).toBeGreaterThanOrEqual(30 * 24 * 60 * 60 * 1000 - 1000)
    expect(expires).toBeLessThanOrEqual(30 * 24 * 60 * 60 * 1000 + 1000)
    expect(result).toMatchObject({ state: 'ACTIVE', contactPhone: '+15551234567' })
  })

  it('ignores client-supplied status, expiry and owner', async () => {
    mocks.readBody.mockResolvedValue(
      validBody({ status: 'FOUND', expiresAt: '2099-01-01', ownerId: 'someone-else' })
    )
    await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.create.mock.calls[0][0]
    expect(data.status).toBe('LOST')
    expect(data.ownerId).toBe('owner-1')
    expect(data.expiresAt.getFullYear()).toBeLessThan(2099)
  })

  it('defaults both phone toggles on', async () => {
    const { showPhone: _s, offerWhatsApp: _w, ...body } = validBody()
    mocks.readBody.mockResolvedValue(body)
    await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.create.mock.calls[0][0]
    expect(data.showPhone).toBe(true)
    expect(data.offerWhatsApp).toBe(true)
  })

  it('enforces at most 2 active posts (409) inside a locked transaction', async () => {
    mocks.prisma.lostDogPost.count.mockResolvedValue(2)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.prisma.$queryRaw).toHaveBeenCalled()
    expect(mocks.prisma.lostDogPost.create).not.toHaveBeenCalled()
    const { where } = mocks.prisma.lostDogPost.count.mock.calls[0][0]
    expect(where).toMatchObject({ ownerId: 'owner-1', status: 'LOST' })
    expect(where.expiresAt.gt).toBeInstanceOf(Date)
  })

  it('allows a second active post', async () => {
    mocks.prisma.lostDogPost.count.mockResolvedValue(1)
    await expect(handler(createMockEvent())).resolves.toMatchObject({ state: 'ACTIVE' })
  })

  it.each([
    ['no photos', { photoUrls: [] }, 'at least one photo'],
    ['4 photos', { photoUrls: [photo, photo, photo, photo] }, 'at most 3'],
    ['non-Cloudinary photo', { photoUrls: ['https://evil.example/x.jpg'] }, 'uploaded images'],
    ['description over 280', { description: 'x'.repeat(281) }, '280'],
    ['phone without country code', { contactPhone: '555 123 4567' }, 'country code'],
    ['too-short phone', { contactPhone: '+1 555' }, 'valid phone'],
    ['missing name', { dogName: '  ' }, 'name is required'],
    ['missing pin', { latitude: undefined }, 'pin'],
    ['future last-seen time', { lastSeenAt: '2999-01-01T00:00:00Z' }, 'future'],
    ['non-boolean toggle', { showPhone: 'yes' }, 'showPhone'],
    ['street address as area', { areaLabel: '12 Oranienstraße, Kreuzberg' }, 'street address'],
    ['postal code in area', { areaLabel: 'Kreuzberg, 10997 Berlin' }, 'street address'],
  ])('rejects %s with 400', async (_label, overrides, message) => {
    mocks.readBody.mockResolvedValue(validBody(overrides))

    const error = await handler(createMockEvent()).catch((e: unknown) => e)
    expect(error).toMatchObject({ statusCode: 400 })
    expect((error as Error).message.toLowerCase()).toContain(message.toLowerCase())
    expect(mocks.prisma.lostDogPost.create).not.toHaveBeenCalled()
  })

  it('accepts exactly 3 photos and a 280-character description', async () => {
    mocks.readBody.mockResolvedValue(
      validBody({ photoUrls: [photo, photo, photo], description: 'y'.repeat(280) })
    )
    await expect(handler(createMockEvent())).resolves.toBeTruthy()
  })

  it('falls back to a coordinates label when no area label is given', async () => {
    mocks.readBody.mockResolvedValue(validBody({ areaLabel: '' }))
    await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.create.mock.calls[0][0]
    expect(data.areaLabel).toBe('the pinned area (52.520, 13.405)')
  })

  it('stores a neighborhood label with a numbered block', async () => {
    mocks.readBody.mockResolvedValue(validBody({ areaLabel: 'Koramangala 4th Block, Bengaluru' }))
    await handler(createMockEvent())

    const { data } = mocks.prisma.lostDogPost.create.mock.calls[0][0]
    expect(data.areaLabel).toBe('Koramangala 4th Block, Bengaluru')
  })

  it('rejects a non-object body', async () => {
    mocks.readBody.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })
})
