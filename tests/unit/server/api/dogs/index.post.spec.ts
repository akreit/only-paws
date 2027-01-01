import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setupServerMocks, createMockEvent, makeError } from '../../../../helpers/server'
import { PUBLIC_DOG_SELECT } from '#server/utils/public-user'

const mocks = setupServerMocks()
const handler = (await import('#server/api/dogs/index.post')).default

const owner = { id: 'owner-1', clerkUserId: 'clerk_owner' }
const PUBLIC_ID = 'only-paws/users/owner-1/dogs/bruno'

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    name: '  Bruno ',
    breed: 'Mixed / indie',
    sex: 'MALE',
    size: 'LARGE',
    birthYear: 2020,
    getsAlongWith: 'FEMALES',
    fineWithSizes: 'BOTH',
    playStyle: 'GENTLE',
    meetingNewDogs: 'NEEDS_SLOW_INTRO',
    ...overrides,
  }
}

describe('POST /api/dogs', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.createError.mockImplementation(makeError)
    mocks.useRuntimeConfig.mockReturnValue({ public: { cloudinaryCloudName: 'demo' } })
    mocks.requireAuth.mockResolvedValue('clerk_owner')
    mocks.prisma.user.findUnique.mockResolvedValue(owner)
    mocks.readBody.mockResolvedValue(validBody())
    mocks.prisma.$queryRaw.mockResolvedValue([{ id: 'owner-1' }])
    mocks.prisma.$transaction.mockImplementation(async (fn: (tx: typeof mocks.prisma) => unknown) =>
      fn(mocks.prisma)
    )
    mocks.prisma.dog.count.mockResolvedValue(0)
    mocks.prisma.dog.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => {
        const { ownerId: _ownerId, photoPublicId: _publicId, ...rest } = data
        return { id: 'dog-1', photoUrl: null, ...rest }
      }
    )
  })

  it('requires authentication (401)', async () => {
    mocks.requireAuth.mockRejectedValue(makeError({ statusCode: 401, message: 'Unauthorized' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
    expect(mocks.prisma.dog.create).not.toHaveBeenCalled()
  })

  it('creates the dog for the signed-in owner and returns 201 with public fields', async () => {
    const result = await handler(createMockEvent())

    expect(mocks.prisma.dog.create).toHaveBeenCalledWith({
      data: {
        ownerId: 'owner-1',
        name: 'Bruno',
        breed: 'Mixed / indie',
        sex: 'MALE',
        size: 'LARGE',
        birthYear: 2020,
        getsAlongWith: 'FEMALES',
        fineWithSizes: 'BOTH',
        playStyle: 'GENTLE',
        meetingNewDogs: 'NEEDS_SLOW_INTRO',
      },
      select: PUBLIC_DOG_SELECT,
    })
    expect(mocks.setResponseStatus).toHaveBeenCalledWith(expect.anything(), 201)
    expect(result).toMatchObject({ id: 'dog-1', name: 'Bruno' })
  })

  it('needs only a name; facts default to NOT_SURE and the rest to null', async () => {
    mocks.readBody.mockResolvedValue({ name: 'Coco' })
    await handler(createMockEvent())

    expect(mocks.prisma.dog.create.mock.calls[0][0].data).toEqual({
      ownerId: 'owner-1',
      name: 'Coco',
      breed: null,
      sex: null,
      size: null,
      birthYear: null,
      getsAlongWith: 'NOT_SURE',
      fineWithSizes: 'NOT_SURE',
      playStyle: 'NOT_SURE',
      meetingNewDogs: 'NOT_SURE',
    })
  })

  it('ignores a client-supplied owner and photo URL', async () => {
    mocks.readBody.mockResolvedValue(
      validBody({ ownerId: 'someone-else', photoUrl: 'https://evil.example/x.jpg' })
    )
    await handler(createMockEvent())

    const { data } = mocks.prisma.dog.create.mock.calls[0][0]
    expect(data.ownerId).toBe('owner-1')
    expect(data).not.toHaveProperty('photoUrl')
  })

  it('locks the owner row and rejects a 6th dog with 409', async () => {
    mocks.prisma.dog.count.mockResolvedValue(5)

    await expect(handler(createMockEvent())).rejects.toMatchObject({
      statusCode: 409,
      message: 'You can add at most 5 dogs',
    })
    expect(mocks.prisma.$transaction).toHaveBeenCalled()
    const [sql, ...values] = mocks.prisma.$queryRaw.mock.calls[0]
    expect(sql.join('?')).toBe('SELECT id FROM "User" WHERE id = ? FOR UPDATE')
    expect(values).toEqual(['owner-1'])
    expect(mocks.prisma.dog.count).toHaveBeenCalledWith({ where: { ownerId: 'owner-1' } })
    expect(mocks.prisma.dog.create).not.toHaveBeenCalled()
  })

  it('locks before counting, so concurrent adds serialize', async () => {
    const order: string[] = []
    mocks.prisma.$queryRaw.mockImplementation(async () => order.push('lock'))
    mocks.prisma.dog.count.mockImplementation(async () => {
      order.push('count')
      return 4
    })
    await handler(createMockEvent())
    expect(order).toEqual(['lock', 'count'])
    expect(mocks.prisma.dog.create).toHaveBeenCalled()
  })

  it('builds the photo URL server-side from a public id in the owner folder', async () => {
    mocks.readBody.mockResolvedValue(validBody({ photoPublicId: PUBLIC_ID, photoFormat: 'JPEG' }))
    await handler(createMockEvent())

    const { data } = mocks.prisma.dog.create.mock.calls[0][0]
    expect(data.photoUrl).toBe(`https://res.cloudinary.com/demo/image/upload/${PUBLIC_ID}.jpg`)
    expect(data.photoPublicId).toBe(PUBLIC_ID)
  })

  it.each([
    ['other user folder', { photoPublicId: 'only-paws/users/owner-2/dogs/x', photoFormat: 'png' }],
    ['prefix lookalike', { photoPublicId: 'only-paws/users/owner-10/x', photoFormat: 'png' }],
    ['dot-dot', { photoPublicId: 'only-paws/users/owner-1/../owner-2/x', photoFormat: 'png' }],
    [
      'transformation',
      { photoPublicId: 'only-paws/users/owner-1/l_fetch:aHR0cA==', photoFormat: 'png' },
    ],
    ['unsupported format', { photoPublicId: PUBLIC_ID, photoFormat: 'gif' }],
    ['missing format', { photoPublicId: PUBLIC_ID }],
  ])('rejects a dog photo with %s (400)', async (_label, overrides) => {
    mocks.readBody.mockResolvedValue(validBody(overrides))
    const error = await handler(createMockEvent()).catch((e: unknown) => e)
    expect(error).toMatchObject({ statusCode: 400 })
    expect((error as Error).message).toContain('Invalid dog photo')
    expect(mocks.prisma.dog.create).not.toHaveBeenCalled()
  })

  it('returns 500 when image hosting is not configured and a photo is sent', async () => {
    mocks.useRuntimeConfig.mockReturnValue({ public: {} })
    mocks.readBody.mockResolvedValue(validBody({ photoPublicId: PUBLIC_ID, photoFormat: 'png' }))
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 500 })
  })

  it.each([
    ['missing name', { name: '   ' }, 'name is required'],
    ['name over 60', { name: 'a'.repeat(61) }, '60'],
    ['breed over 100', { breed: 'a'.repeat(101) }, '100'],
    ['bad sex', { sex: 'BOY' }, 'Sex'],
    ['bad size', { size: 'XL' }, 'Size'],
    ['birth year before 1995', { birthYear: 1994 }, 'Birth year'],
    ['future birth year', { birthYear: new Date().getFullYear() + 1 }, 'Birth year'],
    ['fractional birth year', { birthYear: 2020.5 }, 'Birth year'],
    ['bad fact', { meetingNewDogs: 'GRUMPY' }, 'meetingNewDogs'],
    ['non-boolean clearPhoto', { clearPhoto: 'yes' }, 'clearPhoto'],
  ])('rejects %s with 400', async (_label, overrides, message) => {
    mocks.readBody.mockResolvedValue(validBody(overrides))

    const error = await handler(createMockEvent()).catch((e: unknown) => e)
    expect(error).toMatchObject({ statusCode: 400 })
    expect((error as Error).message).toContain(message)
    expect(mocks.prisma.dog.create).not.toHaveBeenCalled()
  })

  it('rejects a non-object body', async () => {
    mocks.readBody.mockResolvedValue(null)
    await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
  })
})
