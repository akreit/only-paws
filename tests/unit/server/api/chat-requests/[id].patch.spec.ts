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
  sender: { id: 'other', username: 'alex', discoverable: true, dogs: [{ id: 'dog-1' }] },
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
    mocks.prisma.chatRequest.updateMany.mockResolvedValue({ count: 1 })
    let reads = 0
    mocks.prisma.chatRequest.findUnique.mockImplementation(async () => {
      reads += 1
      if (reads === 1) return pendingRequest
      const status = (await mocks.readBody()).status
      return { ...pendingRequest, status }
    })
    mocks.prisma.chatRequest.findFirst.mockResolvedValue({ id: 'cr_1' })
  })

  it('rejects invalid status with 400', async () => {
    mocks.readBody.mockResolvedValue({ status: 'PENDING' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it('returns 404 for non-recipients so request IDs are not leaked', async () => {
    mocks.prisma.chatRequest.findUnique.mockResolvedValue({
      ...pendingRequest,
      recipientId: 'someone_else',
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.prisma.chatRequest.updateMany).not.toHaveBeenCalled()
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

    expect(mocks.prisma.chatRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'cr_1', recipientId: 'me', status: 'PENDING' },
      data: { status: 'ACCEPTED' },
    })
    expect(result).toMatchObject({
      id: 'cr_1',
      status: 'ACCEPTED',
      otherUser: { ...pendingRequest.sender, hasDog: true },
    })
  })

  it('allows recipient to decline even if discoverable was turned off', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ ...me, discoverable: false })
    mocks.readBody.mockResolvedValue({ status: 'DECLINED' })

    const result = (await handler(createMockEvent())) as Record<string, unknown>
    expect(result).toMatchObject({ id: 'cr_1', status: 'DECLINED' })
  })

  it('returns 409 when a concurrent response already resolved the request', async () => {
    mocks.prisma.chatRequest.updateMany.mockResolvedValue({ count: 0 })
    mocks.prisma.chatRequest.findFirst.mockResolvedValue({ id: 'cr_1' })

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 409 })
  })

  it('returns 404 when the atomic update matches nothing and the caller is not the recipient', async () => {
    mocks.prisma.chatRequest.updateMany.mockResolvedValue({ count: 0 })
    mocks.prisma.chatRequest.findFirst.mockResolvedValue(null)

    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
  })
})
