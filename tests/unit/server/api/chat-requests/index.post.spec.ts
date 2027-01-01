import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockDog } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/chat-requests/index.post')).default

const me = { id: 'me', clerkUserId: 'clerk_me', discoverable: true }
const recipient = {
  id: 'other',
  username: 'sam',
  avatarUrl: null,
  profilePhotoUrl: null,
  bio: null,
  homeCity: 'Seattle',
  neighborhood: 'Ballard',
  dogs: [createMockDog({ name: 'Luna', breed: 'Corgi' })],
  lookingFor: ['FRIENDS'],
  discoverable: true,
}

describe('POST /api/chat-requests', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_me')
    mocks.readBody.mockResolvedValue({ recipientId: 'other', message: 'Want to walk dogs?' })
    mocks.prisma.chatRequest.findUnique.mockResolvedValue(null)
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce(recipient)
    mocks.prisma.chatRequest.findMany.mockResolvedValue([])
    mocks.prisma.$queryRaw.mockResolvedValue([{ id: 'me' }])
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.prisma) => unknown) =>
      fn(mocks.prisma)
    )
    mocks.prisma.chatRequest.create.mockResolvedValue({
      id: 'cr_1',
      senderId: 'me',
      recipientId: 'other',
      message: 'Want to walk dogs?',
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  })

  it('requires authentication', async () => {
    mocks.requireAuth.mockRejectedValue(new Error('Unauthorized'))
    await expect(handler(createMockEvent())).rejects.toThrow('Unauthorized')
  })

  it('rejects self-requests with 400', async () => {
    mocks.readBody.mockResolvedValue({ recipientId: 'me' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it('rejects messages longer than 300 characters with 400', async () => {
    mocks.readBody.mockResolvedValue({ recipientId: 'other', message: 'x'.repeat(301) })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it('blocks chat request with 403 when sender has discoverable off', async () => {
    mocks.prisma.user.findUnique.mockReset().mockResolvedValueOnce({ ...me, discoverable: false })

    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 403,
      message: expect.stringContaining('Open to meeting other owners'),
    })
    expect(mocks.prisma.chatRequest.create).not.toHaveBeenCalled()
  })

  it('blocks chat request with 404 when recipient has discoverable off', async () => {
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce({ ...recipient, discoverable: false })

    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 404,
      message: 'Person not found',
    })
    expect(mocks.prisma.chatRequest.create).not.toHaveBeenCalled()
  })

  it('returns 409 if a chat request already exists in either direction', async () => {
    mocks.prisma.chatRequest.findUnique.mockResolvedValue({
      id: 'cr_existing',
      status: 'DECLINED',
    })

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
    expect(mocks.prisma.chatRequest.findUnique).toHaveBeenCalledWith({
      where: { pairKey: 'me:other' },
    })
    expect(mocks.prisma.chatRequest.create).not.toHaveBeenCalled()
  })

  it('returns 409 when a concurrent insert hits the canonical pair unique constraint', async () => {
    mocks.prisma.chatRequest.create.mockRejectedValue(
      Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })
    )

    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 409,
      message: 'A chat request already exists between you and this person',
    })
  })

  it('locks the sender row inside a transaction before counting and creating', async () => {
    await handler(createMockEvent())

    expect(mocks.prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(mocks.prisma.$queryRaw).toHaveBeenCalled()
    const sql = mocks.prisma.$queryRaw.mock.calls[0]?.[0]
    const text = Array.isArray(sql) ? sql.join(' ') : String(sql)
    expect(text).toContain('FOR UPDATE')
    expect(mocks.prisma.chatRequest.create).toHaveBeenCalled()
  })

  it('returns 429 when the sender has reached the hourly chat request limit', async () => {
    const oldest = new Date(Date.now() - 10 * 60 * 1000)
    mocks.prisma.chatRequest.findMany.mockResolvedValue(
      Array.from({ length: 20 }, () => ({ createdAt: oldest }))
    )

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 429 })
    expect(mocks.prisma.chatRequest.create).not.toHaveBeenCalled()
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      expect.anything(),
      'Retry-After',
      expect.any(Number)
    )
  })

  it('creates a PENDING chat request when both users have discoverable on', async () => {
    const result = (await handler(createMockEvent())) as Record<string, unknown>

    expect(mocks.prisma.chatRequest.create).toHaveBeenCalledWith({
      data: {
        senderId: 'me',
        recipientId: 'other',
        pairKey: 'me:other',
        message: 'Want to walk dogs?',
      },
    })
    expect(result).toMatchObject({
      id: 'cr_1',
      status: 'PENDING',
      otherUser: { ...recipient, hasDog: true },
    })
  })
})
