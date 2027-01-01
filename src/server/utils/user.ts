import type { H3Event } from 'h3'
import { USER_DOGS_QUERY } from './public-user'

/**
 * Requires an authenticated Clerk user and returns the matching database user,
 * creating a bare row on first contact so routes don't race the client-side
 * `/api/users/sync` call. Email/username/avatar are filled in by that sync.
 */
export async function requireDbUser(event: H3Event) {
  const clerkUserId = await requireAuth(event)

  // Read first; upsert (not create) on a miss so concurrent first requests don't conflict
  return withDatabaseErrorHandling(
    async () =>
      (await prisma.user.findUnique({ where: { clerkUserId } })) ??
      (await prisma.user.upsert({
        where: { clerkUserId },
        update: {},
        create: { clerkUserId },
      }))
  )
}

export async function getOptionalDbUser(event: H3Event) {
  const clerkUserId = typeof getOptionalAuth === 'function' ? getOptionalAuth(event) : null
  if (!clerkUserId) return null

  return withDatabaseErrorHandling(() => prisma.user.findUnique({ where: { clerkUserId } }))
}

/** Include for any user row passed to `toCurrentUser`, so responses carry the user's dogs. */
export const CURRENT_USER_INCLUDE = { dogs: USER_DOGS_QUERY } as const

type CurrentUserSource = {
  id: string
  clerkUserId: string
  email: string | null
  username: string | null
  bio: string | null
  avatarUrl: string | null
  homeCity: string | null
  neighborhood?: string | null
  /** Loaded with `CURRENT_USER_INCLUDE` (public dog fields, oldest first) */
  dogs: unknown[]
  lookingFor: string[]
  createdAt: Date
  updatedAt: Date
  instagramHandle: string | null
  profilePhotoUrl: string | null
  profilePhotoPublicId: string | null
  discoverable: boolean
  discoverablePromptDismissedAt?: Date | null
  approxLatitude: number | null
  approxLongitude: number | null
  approxLocationUpdatedAt: Date | null
}

/** The signed-in user's own profile (includes email/clerkUserId, so never return it publicly). */
export function toCurrentUser<T extends CurrentUserSource>(user: T) {
  return {
    id: user.id,
    clerkUserId: user.clerkUserId,
    email: user.email,
    username: user.username,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    homeCity: user.homeCity,
    neighborhood: user.neighborhood ?? null,
    hasDog: (user.dogs?.length ?? 0) > 0,
    dogs: user.dogs ?? [],
    lookingFor: user.lookingFor,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    instagramHandle: user.instagramHandle,
    profilePhotoUrl: user.profilePhotoUrl,
    profilePhotoPublicId: user.profilePhotoPublicId,
    // Meet people: whether a location is set, never the coordinates (or jitter)
    discoverable: user.discoverable,
    discoverablePromptDismissed: user.discoverablePromptDismissedAt != null,
    hasApproxLocation: user.approxLatitude != null && user.approxLongitude != null,
    approxLocationUpdatedAt: user.approxLocationUpdatedAt,
  }
}
