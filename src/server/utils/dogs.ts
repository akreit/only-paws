import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import { MAX_DOGS_PER_OWNER, validateDogInput } from '#shared/utils/dogs'
import type { DogFields } from '#shared/utils/dogs'

export interface DogWriteData extends Partial<DogFields> {
  photoUrl?: string | null
  photoPublicId?: string | null
}

/**
 * Validates a create (name required, facts default to "Not sure") or partial edit body.
 * A photo is claimed with `photoPublicId` + `photoFormat` (URL built server-side, never a
 * raw client `photoUrl`) and removed with `clearPhoto: true` or `photoPublicId: null`.
 * Unknown fields such as ownerId or photoUrl are ignored.
 */
export function parseDogInput(
  event: H3Event,
  input: unknown,
  { userId, partial = false }: { userId: string; partial?: boolean }
): DogWriteData {
  const result = partial ? validateDogInput(input, { partial: true }) : validateDogInput(input)
  if (!result.ok) {
    throw createError({
      statusCode: 400,
      message: `Invalid dog: ${result.errors.map((e) => e.message).join('; ')}`,
    })
  }
  const data: DogWriteData = { ...result.value }
  const body = input as Record<string, unknown>

  if (body.clearPhoto !== undefined && typeof body.clearPhoto !== 'boolean') {
    throw createError({ statusCode: 400, message: 'clearPhoto must be a boolean' })
  }

  if (body.clearPhoto === true || body.photoPublicId === null) {
    data.photoUrl = null
    data.photoPublicId = null
  } else if (body.photoPublicId !== undefined) {
    const photo = ownedCloudinaryPhoto(event, {
      publicId: body.photoPublicId,
      format: body.photoFormat,
      userId,
      label: 'dog photo',
    })
    data.photoUrl = photo.url
    data.photoPublicId = photo.publicId
  }

  return data
}

/**
 * Locks the owner's row, then rejects when they already have the maximum number of dogs.
 * Call first inside the transaction that creates the dog, so concurrent adds serialize.
 */
export async function assertDogCapacity(tx: Prisma.TransactionClient, ownerId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${ownerId} FOR UPDATE`
  const count = await tx.dog.count({ where: { ownerId } })
  if (count >= MAX_DOGS_PER_OWNER) {
    throw createError({
      statusCode: 409,
      message: `You can add at most ${MAX_DOGS_PER_OWNER} dogs`,
    })
  }
}

/** Signed-in owner + their dog, or 401 / 404 / 403. */
export async function requireOwnedDog(event: H3Event) {
  const me = await requireDbUser(event)
  const id = getRouterParam(event, 'id')?.trim()
  if (!id) throw createError({ statusCode: 400, message: 'Dog ID is required' })

  const dog = await withDatabaseErrorHandling(() =>
    prisma.dog.findUnique({ where: { id }, select: { id: true, ownerId: true } })
  )
  if (!dog) throw createError({ statusCode: 404, message: 'Dog not found' })
  if (dog.ownerId !== me.id) {
    throw createError({ statusCode: 403, message: 'Only the owner can change this dog' })
  }
  return { me, dog }
}
