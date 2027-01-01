import type { H3Event } from 'h3'
import type { Prisma } from '@prisma/client'
import {
  MAX_ACTIVE_LOST_DOG_POSTS,
  normalizePhoneNumber,
  validateLostDogArea,
  validateLostDogCoordinates,
  validateLostDogDescription,
  validateLostDogLastSeenAt,
  validateLostDogName,
  validateLostDogPhotos,
} from '#shared/utils/lost-dogs'

export interface LostDogPostData {
  dogName?: string
  photoUrls?: string[]
  latitude?: number
  longitude?: number
  areaLabel?: string
  lastSeenAt?: Date
  description?: string | null
  contactPhone?: string
  showPhone?: boolean
  offerWhatsApp?: boolean
}

type Check<T> = { ok: true; value: T } | { ok: false; error: string }

function unwrap<T>(result: Check<T>): T {
  if (!result.ok) throw createError({ statusCode: 400, message: result.error })
  return result.value
}

function parseToggle(body: Record<string, unknown>, field: 'showPhone' | 'offerWhatsApp') {
  const value = body[field]
  if (value !== undefined && typeof value !== 'boolean') {
    throw createError({ statusCode: 400, message: `${field} must be a boolean` })
  }
  return value
}

/**
 * Validates a create (all required fields) or partial edit body. Unknown fields such as
 * status, expiresAt or ownerId are ignored: those only change through found/renew.
 */
export function parseLostDogInput(
  input: unknown,
  { partial = false, now = new Date() }: { partial?: boolean; now?: Date } = {}
): LostDogPostData {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw createError({ statusCode: 400, message: 'Body must be an object' })
  }
  const body = input as Record<string, unknown>
  const has = (field: string) => !partial || body[field] !== undefined
  const data: LostDogPostData = {}

  if (has('dogName')) data.dogName = unwrap(validateLostDogName(body.dogName))
  if (has('photoUrls')) data.photoUrls = unwrap(validateLostDogPhotos(body.photoUrls))
  if (has('lastSeenAt')) data.lastSeenAt = unwrap(validateLostDogLastSeenAt(body.lastSeenAt, now))
  if (has('description')) data.description = unwrap(validateLostDogDescription(body.description))
  if (has('contactPhone')) data.contactPhone = unwrap(normalizePhoneNumber(body.contactPhone))

  if (has('latitude') || has('longitude')) {
    const coords = unwrap(validateLostDogCoordinates(body.latitude, body.longitude))
    data.latitude = coords.latitude
    data.longitude = coords.longitude
    // The area label always follows the pin
    data.areaLabel = unwrap(validateLostDogArea(body.areaLabel, coords.latitude, coords.longitude))
  }

  const showPhone = parseToggle(body, 'showPhone')
  const offerWhatsApp = parseToggle(body, 'offerWhatsApp')
  if (showPhone !== undefined) data.showPhone = showPhone
  else if (!partial) data.showPhone = true
  if (offerWhatsApp !== undefined) data.offerWhatsApp = offerWhatsApp
  else if (!partial) data.offerWhatsApp = true

  return data
}

export function activeLostDogWhere(now: Date = new Date()) {
  return { status: 'LOST' as const, expiresAt: { gt: now } }
}

/**
 * Locks the owner's row, the common lock serializing changes to their active posts. Call
 * first inside the transaction that writes, before reading anything the write depends on.
 */
export async function lockLostDogOwner(tx: Prisma.TransactionClient, ownerId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${ownerId} FOR UPDATE`
}

/**
 * Rejects when the owner already has the maximum number of active posts. Call inside the
 * same transaction as the write, after `lockLostDogOwner`, so concurrent requests serialize.
 */
export async function assertLostDogCapacity(
  tx: Prisma.TransactionClient,
  ownerId: string,
  now: Date
) {
  const active = await tx.lostDogPost.count({
    where: { ownerId, ...activeLostDogWhere(now) },
  })
  if (active >= MAX_ACTIVE_LOST_DOG_POSTS) {
    throw createError({
      statusCode: 409,
      message: `You can have at most ${MAX_ACTIVE_LOST_DOG_POSTS} active lost dog alerts. Mark one as found first.`,
    })
  }
}

/** Re-reads the post under the owner lock; it may have been deleted meanwhile (404). */
export async function findLockedLostDogPost(tx: Prisma.TransactionClient, id: string) {
  const post = await tx.lostDogPost.findUnique({ where: { id } })
  if (!post) throw createError({ statusCode: 404, message: 'Lost dog alert not found' })
  return post
}

/** Signed-in owner + their post, or 401 / 404 / 403. */
export async function requireOwnedLostDogPost(event: H3Event) {
  const me = await requireDbUser(event)
  const id = getRouterParam(event, 'id')?.trim()
  if (!id) throw createError({ statusCode: 400, message: 'Post ID is required' })

  const post = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.findUnique({ where: { id } })
  )
  if (!post) throw createError({ statusCode: 404, message: 'Lost dog alert not found' })
  if (post.ownerId !== me.id) {
    throw createError({ statusCode: 403, message: 'Only the owner can change this alert' })
  }
  return { me, post }
}
