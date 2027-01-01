import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'

const mocks = setupServerMocks()
const handler = (await import('#server/api/chat-requests/index.get')).default

const me = { id: 'me', clerkUserId: 'clerk_me', discoverable: true }

describe('GET /api/chat-requests', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_me')
    mocks.prisma.user.findUnique.mockResolvedValue(me)
  })

  it('returns incoming and outgoing requests filtered to discoverable users only', async () => {
    mocks.prisma.chatRequest.findMany
      .mockResolvedValueOnce([
        {
          id: 'cr_in',
          senderId: 'u2',
          recipientId: 'me',
          message: 'Hi!',
          status: 'PENDING',
          sender: { id: 'u2', username: 'maya', discoverable: true },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'cr_out',
          senderId: 'me',
          recipientId: 'u3',
          message: null,
          status: 'ACCEPTED',
          recipient: { id: 'u3', username: 'leo', discoverable: true, dogs: [{ id: 'd3' }] },
        },
      ])

    const result = (await handler(createMockEvent())) as {
      incoming: Record<string, unknown>[]
      outgoing: Record<string, unknown>[]
    }

    expect(mocks.prisma.chatRequest.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { recipientId: 'me', sender: { discoverable: true } },
      })
    )
    expect(mocks.prisma.chatRequest.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { senderId: 'me', recipient: { discoverable: true } },
      })
    )
    expect(result.incoming[0]).toMatchObject({
      id: 'cr_in',
      otherUser: { id: 'u2', hasDog: false },
    })
    expect(result.outgoing[0]).toMatchObject({
      id: 'cr_out',
      otherUser: { id: 'u3', hasDog: true, dogs: [{ id: 'd3' }] },
    })
  })
})
