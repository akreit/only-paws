import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockDog } from '../../../../fixtures/factories'

const mocks = setupServerMocks()
const handler = (await import('#server/api/people/[id].get')).default

const me = {
  id: 'me',
  clerkUserId: 'clerk_me',
  discoverable: true,
}

const targetUser = {
  id: 'other',
  username: 'alex',
  avatarUrl: null,
  profilePhotoUrl: null,
  bio: 'Early morning walks',
  homeCity: 'Austin',
  neighborhood: 'Zilker',
  dogs: [createMockDog({ name: 'Milo', breed: 'Labrador', meetingNewDogs: 'NEEDS_SLOW_INTRO' })],
  lookingFor: ['PLAYDATES'],
  discoverable: true,
}
/** The card as returned: dogs included, hasDog derived from them */
const expectedPerson = { ...targetUser, hasDog: true }

describe('GET /api/people/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_me')
    mocks.getRouterParam.mockReturnValue('other')
    mocks.prisma.user.findUnique.mockResolvedValueOnce(me).mockResolvedValueOnce(targetUser)
    mocks.prisma.chatRequest.findFirst.mockResolvedValue(null)
  })

  it('requires authentication', async () => {
    mocks.requireAuth.mockRejectedValue(new Error('Unauthorized'))
    await expect(handler(createMockEvent())).rejects.toThrow('Unauthorized')
  })

  it('returns 404 when the target user has discoverable off (cannot be found)', async () => {
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce({ ...targetUser, discoverable: false })

    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 404,
      message: 'Person not found',
    })
  })

  it('returns 404 when the target user does not exist', async () => {
    mocks.prisma.user.findUnique.mockReset().mockResolvedValueOnce(me).mockResolvedValueOnce(null)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })

  it('sets canRequestChat=true only when both users have discoverable on and no request exists', async () => {
    const result = (await handler(createMockEvent())) as Record<string, unknown>

    expect(result).toEqual({
      person: expectedPerson,
      canRequestChat: true,
      chatRequest: null,
    })
    expect(mocks.prisma.user.findUnique).toHaveBeenLastCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          dogs: expect.objectContaining({ select: expect.any(Object) }),
        }),
      })
    )
  })

  it('returns hasDog=false and no dogs for an owner without dogs', async () => {
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce({ ...targetUser, dogs: [] })

    const result = (await handler(createMockEvent())) as { person: Record<string, unknown> }
    expect(result.person).toMatchObject({ hasDog: false, dogs: [] })
  })

  it('sets canRequestChat=false when the viewer has discoverable off', async () => {
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce({ ...me, discoverable: false })
      .mockResolvedValueOnce(targetUser)

    const result = (await handler(createMockEvent())) as Record<string, unknown>

    expect(result.canRequestChat).toBe(false)
    expect(result.person).toEqual(expectedPerson)
  })

  it('sets canRequestChat=false and returns existing chatRequest when one exists', async () => {
    const existing = {
      id: 'cr_1',
      senderId: 'me',
      recipientId: 'other',
      message: 'Hi!',
      status: 'PENDING',
      createdAt: new Date('2026-12-26T00:00:00Z'),
      updatedAt: new Date('2026-12-26T00:00:00Z'),
    }
    mocks.prisma.chatRequest.findFirst.mockResolvedValue(existing)

    const result = (await handler(createMockEvent())) as Record<string, unknown>

    expect(result.canRequestChat).toBe(false)
    expect(result.chatRequest).toMatchObject({
      id: 'cr_1',
      status: 'PENDING',
      otherUser: expectedPerson,
    })
  })

  it('allows viewing own profile even if discoverable is off, with canRequestChat=false', async () => {
    mocks.getRouterParam.mockReturnValue('me')
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce({ ...me, discoverable: false })
      .mockResolvedValueOnce({ ...targetUser, id: 'me', discoverable: false })

    const result = (await handler(createMockEvent())) as Record<string, unknown>
    expect(result.canRequestChat).toBe(false)
    expect(result.chatRequest).toBeNull()
  })
  it('does not expose instagramHandle unless the chat request is accepted', async () => {
    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce({ ...targetUser, instagramHandle: 'alex.paws' })
    mocks.prisma.chatRequest.findFirst.mockResolvedValue({
      id: 'cr_1',
      senderId: 'me',
      recipientId: 'other',
      message: null,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const pending = (await handler(createMockEvent())) as { person: Record<string, unknown> }
    expect(pending.person).not.toHaveProperty('instagramHandle')

    mocks.prisma.user.findUnique
      .mockReset()
      .mockResolvedValueOnce(me)
      .mockResolvedValueOnce({ ...targetUser, instagramHandle: 'alex.paws' })
    mocks.prisma.chatRequest.findFirst.mockResolvedValue({
      id: 'cr_1',
      senderId: 'me',
      recipientId: 'other',
      message: null,
      status: 'ACCEPTED',
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const accepted = (await handler(createMockEvent())) as { person: Record<string, unknown> }
    expect(accepted.person.instagramHandle).toBe('alex.paws')
  })
})
