import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'

const mocks = setupServerMocks()
const handler = (await import('#server/api/dogs/[id].delete')).default

describe('DELETE /api/dogs/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'owner-1', clerkUserId: 'clerk_owner' })
    mocks.getRouterParam.mockReturnValue('dog-1')
    mocks.prisma.dog.findUnique.mockResolvedValue({ id: 'dog-1', ownerId: 'owner-1' })
    mocks.prisma.dog.delete.mockResolvedValue({ id: 'dog-1' })
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
    expect(mocks.prisma.dog.delete).not.toHaveBeenCalled()
  })

  it('returns 404 for an unknown dog', async () => {
    mocks.prisma.dog.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.prisma.dog.delete).not.toHaveBeenCalled()
  })

  it("returns 403 for someone else's dog", async () => {
    mocks.prisma.dog.findUnique.mockResolvedValue({ id: 'dog-1', ownerId: 'owner-2' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
    expect(mocks.prisma.dog.delete).not.toHaveBeenCalled()
  })

  it("deletes the owner's dog", async () => {
    await expect(handler(createMockEvent())).resolves.toEqual({ ok: true, id: 'dog-1' })
    expect(mocks.prisma.dog.findUnique).toHaveBeenCalledWith({
      where: { id: 'dog-1' },
      select: { id: true, ownerId: true },
    })
    expect(mocks.prisma.dog.delete).toHaveBeenCalledWith({ where: { id: 'dog-1' } })
  })
})
