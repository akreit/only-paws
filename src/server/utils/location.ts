import { PUBLIC_USER_SELECT } from './public-user'
import type { PlaceCheckInRecord } from '../../../shared/utils/freshness'

export const CHECK_IN_SUMMARY_SELECT = {
  status: true,
  reason: true,
  updatedAt: true,
  userId: true,
} as const

/** Include used wherever locations are listed (map, favorites, profile). */
export const LOCATION_LIST_INCLUDE = {
  photos: {
    take: 1,
    orderBy: { createdAt: 'desc' },
  },
  reviews: true,
  checkIns: {
    select: CHECK_IN_SUMMARY_SELECT,
  },
  _count: {
    select: {
      reviews: true,
      photos: true,
      favorites: true,
    },
  },
} as const

/** Include for a single place's detail view (GET and PATCH /api/locations/[id]). */
export const LOCATION_DETAIL_INCLUDE = {
  photos: {
    include: {
      uploader: { select: PUBLIC_USER_SELECT },
    },
    orderBy: { createdAt: 'desc' },
  },
  reviews: {
    include: {
      author: { select: PUBLIC_USER_SELECT },
    },
    orderBy: { createdAt: 'desc' },
  },
  checkIns: {
    select: CHECK_IN_SUMMARY_SELECT,
  },
  _count: {
    select: {
      reviews: true,
      photos: true,
      favorites: true,
    },
  },
} as const

export function withLocationDetail<
  T extends {
    reviews?: Array<{ rating: number }> | null
    checkIns?: ReadonlyArray<PlaceCheckInRecord> | null
  },
>(location: T, currentUserId?: string | null) {
  const reviews = location.reviews ?? []
  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0

  if ('checkIns' in location) {
    const { checkIns, ...rest } = location
    return {
      ...rest,
      averageRating,
      freshness: summarizeFreshness(checkIns, currentUserId),
    }
  }

  return { ...location, averageRating }
}

export function withAverageRating<
  T extends {
    reviews?: Array<{ rating: number }> | null
    checkIns?: ReadonlyArray<PlaceCheckInRecord> | null
  },
>(location: T) {
  return withLocationDetail(location, null)
}
