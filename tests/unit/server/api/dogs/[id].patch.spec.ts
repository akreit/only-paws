import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { createMockDog } from '../../../../fixtures/factories'
import { PUBLIC_DOG_SELECT } from '#server/utils/public-user'

const mocks = setupServerMocks()
const handler = (await import('#server/api/dogs/[id].patch')).default

const owner = { id: 'owner-1', clerkUserId: 'clerk_owner' }
const PUBLIC_ID = 'only-paws/users/owner-1/dogs/new'

describe('PATCH /api/dogs/[id]', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.useRuntimeConfig.mockReturnValue({ public: { cloudinaryCloudName: 'demo' } })
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue(owner)
    mocks.getRouterParam.mockReturnValue('dog-1')
    mocks.prisma.dog.findUnique.mockResolvedValue({ id: 'dog-1', ownerId: 'owner-1' })
    mocks.prisma.dog.update.mockImplementation(async ({ data }: { data: object }) =>
      createMockDog({ id: 'dog-1', ...data })
    )
    mocks.readBody.mockResolvedValue({ playStyle: 'ROUGH_WRESTLY' })
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
    expect(mocks.prisma.dog.update).not.toHaveBeenCalled()
  })

  it('returns 404 for an unknown dog', async () => {
    mocks.prisma.dog.findUnique.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
    expect(mocks.prisma.dog.update).not.toHaveBeenCalled()
  })

  it("returns 403 for someone else's dog", async () => {
    mocks.prisma.dog.findUnique.mockResolvedValue({ id: 'dog-1', ownerId: 'owner-2' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
    expect(mocks.prisma.dog.update).not.toHaveBeenCalled()
  })

  it('returns 400 without an id', async () => {
    mocks.getRouterParam.mockReturnValue('  ')
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })

  it('updates only the fields sent and returns the public dog', async () => {
    mocks.readBody.mockResolvedValue({ playStyle: 'ROUGH_WRESTLY', breed: '', ownerId: 'x' })

    const result = await handler(createMockEvent())

    expect(mocks.prisma.dog.update).toHaveBeenCalledWith({
      where: { id: 'dog-1' },
      data: { playStyle: 'ROUGH_WRESTLY', breed: null },
      select: PUBLIC_DOG_SELECT,
    })
    expect(result).toMatchObject({ id: 'dog-1', playStyle: 'ROUGH_WRESTLY' })
  })

  it('updates a migrated dog with a 100-character breed', async () => {
    const breed = 'a'.repeat(100)
    mocks.prisma.dog.findUnique.mockResolvedValue({ id: 'dog-1', ownerId: 'owner-1', breed })
    mocks.readBody.mockResolvedValue({ breed, playStyle: 'GENTLE' })

    const result = await handler(createMockEvent())

    expect(mocks.prisma.dog.update).toHaveBeenCalledWith({
      where: { id: 'dog-1' },
      data: { breed, playStyle: 'GENTLE' },
      select: PUBLIC_DOG_SELECT,
    })
    expect(result).toMatchObject({ breed, playStyle: 'GENTLE' })
  })

  it('sets a fact back to NOT_SURE when null is sent', async () => {
    mocks.readBody.mockResolvedValue({ meetingNewDogs: null, sex: null })
    await handler(createMockEvent())
    expect(mocks.prisma.dog.update.mock.calls[0][0].data).toEqual({
      meetingNewDogs: 'NOT_SURE',
      sex: null,
    })
  })

  it('replaces the photo with a server-built URL', async () => {
    mocks.readBody.mockResolvedValue({
      photoPublicId: PUBLIC_ID,
      photoFormat: 'webp',
      photoUrl: 'https://res.cloudinary.com/demo/image/upload/e_blur:2000/x.png',
    })
    await handler(createMockEvent())
    expect(mocks.prisma.dog.update.mock.calls[0][0].data).toEqual({
      photoUrl: `https://res.cloudinary.com/demo/image/upload/${PUBLIC_ID}.webp`,
      photoPublicId: PUBLIC_ID,
    })
  })

  it.each([[{ clearPhoto: true }], [{ photoPublicId: null }]])(
    'clears the photo with %j',
    async (body) => {
      mocks.readBody.mockResolvedValue(body)
      await handler(createMockEvent())
      expect(mocks.prisma.dog.update.mock.calls[0][0].data).toEqual({
        photoUrl: null,
        photoPublicId: null,
      })
    }
  )

  it('rejects a photo from another folder (400)', async () => {
    mocks.readBody.mockResolvedValue({
      photoPublicId: 'only-paws/users/owner-2/dogs/x',
      photoFormat: 'png',
    })
    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 400,
      message: 'Invalid dog photo: wrong folder',
    })
    expect(mocks.prisma.dog.update).not.toHaveBeenCalled()
  })

  it.each([
    ['blank name', { name: ' ' }],
    ['breed over 100', { breed: 'a'.repeat(101) }],
    ['bad size', { size: 'TINY' }],
    ['bad birth year', { birthYear: 1990 }],
    ['bad fact', { getsAlongWith: 'CATS' }],
  ])('rejects %s with 400', async (_label, body) => {
    mocks.readBody.mockResolvedValue(body)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
    expect(mocks.prisma.dog.update).not.toHaveBeenCalled()
  })

  it('rejects an empty update with 400', async () => {
    mocks.readBody.mockResolvedValue({ unknown: 'x' })
    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 400,
      message: 'No changes provided',
    })
  })
})
