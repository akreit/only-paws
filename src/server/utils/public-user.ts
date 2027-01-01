/**
 * The only user fields that may appear on public data (review authors, photo uploaders,
 * commenters). Always use this instead of `include: { author: true }`, which would leak
 * `email` and `clerkUserId`.
 */
export const PUBLIC_USER_SELECT = {
  id: true,
  username: true,
  avatarUrl: true,
  profilePhotoUrl: true,
} as const

/**
 * Dog fields that may be shown wherever the owner is visible. Never the Cloudinary public
 * id or the owner id; dogs have no location of their own.
 */
export const PUBLIC_DOG_SELECT = {
  id: true,
  name: true,
  photoUrl: true,
  breed: true,
  sex: true,
  size: true,
  birthYear: true,
  getsAlongWith: true,
  fineWithSizes: true,
  playStyle: true,
  meetingNewDogs: true,
} as const

/** Nested `dogs` query for a user: public fields, oldest first (id breaks ties). */
export const USER_DOGS_QUERY = {
  select: PUBLIC_DOG_SELECT,
  // Not `as const`: Prisma wants a mutable orderBy array
  orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
}

/** Public fields plus the profile details shown on a people card. Never includes contact info. */
export const PEOPLE_CARD_SELECT = {
  ...PUBLIC_USER_SELECT,
  bio: true,
  homeCity: true,
  neighborhood: true,
  dogs: USER_DOGS_QUERY,
  lookingFor: true,
  discoverable: true,
} as const

/** Adds the derived `hasDog` flag to a people card (or any user selected with its dogs). */
export function toPeopleCard<T extends { dogs?: unknown[] | null }>(user: T) {
  return { ...user, hasDog: (user.dogs?.length ?? 0) > 0 }
}
