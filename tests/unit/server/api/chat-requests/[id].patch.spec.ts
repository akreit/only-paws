import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'

const mocks = setupServerMocks()
const handler = (await import('#server/api/chat-requests/[id].patch')).default

const me = { id: 'me', clerkUserId: 'clerk_me', discoverable: true }
const pendingRequest = {
  id: 'cr_1',
  senderId: 'other',
  recipientId: 'me',
  message: 'Morning walks?',
  status: 'PENDING',
  sender: { id: 'other', username: 'alex', discoverable: true },
}

describe('PATCH /api/chat-requests/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_me')
    mocks.getRouterParam.mockReturnValue('cr_1')
    mocks.readBody.mockResolvedValue({ status: 'ACCEPTED' })
    mocks.prisma.user.findUnique.mockResolvedValue(me)
    mocks.prisma.chatRequest.findUnique.mockResolvedValue(pendingRequest)
    mocks.prisma.chatRequest.update.mockImplementation(async ({ data }) => ({
      ...pendingRequest,
      ...data,
    }))
  })

  it('rejects invalid status with 400', async () => {
    mocks.readBody.mockResolvedValue({ status: 'PENDING' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it('rejects non-recipient with 403', async () => {
    mocks.prisma.chatRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      recipientId: 'someone_else',
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
  })

  it('rejects already resolved request with 409', async () => {
    mocks.prisma.chatRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      status: 'DECLINED',
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
  })

  it('blocks ACCEPTED with 403 if either user has discoverable off', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ ...me, discoverable: false })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

    mocks.prisma.user.findUnique.mockResolvedValue(me)
    mocks.prisma.chatRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      sender: { ...pendingRequest.sender, discoverable: false },
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
  })

  it('allows recipient to accept when both users have discoverable on', async () => {
    const result = (await handler(createMockEvent())) as Record<string, unknown>

    expect(mocks.prisma.chatRequest.update).toHaveBeenCalledWith({
      where: { id: 'cr_1' },
      data: { status: 'ACCEPTED' },
    })
    expect(result).toMatchObject({
      id: 'cr_1',
      status: 'ACCEPTED',
      otherUser: pendingRequest.sender,
    })
  })

  it('allows recipient to decline even if discoverable was turned off', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ ...me, discoverable: false })
    mocks.readBody.mockResolvedValue({ status: 'DECLINED' })

    const result = (await handler(createMockEvent())) as Record<string, unknown>
    expect(result).toMatchObject({ id: 'cr_1', status: 'DECLINED' })
  })
})
