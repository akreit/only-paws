import { describe, expect, it } from 'vitest'
import {
  CHECK_IN_SUMMARY_SELECT,
  LOCATION_LIST_INCLUDE,
  withAverageRating,
  withLocationDetail,
} from '#server/utils/location'

describe('LOCATION_LIST_INCLUDE', () => {
  it('includes the newest photo, reviews and counts', () => {
    expect(LOCATION_LIST_INCLUDE).toEqual({
      photos: { take: 1, orderBy: { createdAt: 'desc' } },
      reviews: true,
      checkIns: { select: CHECK_IN_SUMMARY_SELECT },
      _count: { select: { reviews: true, photos: true, favorites: true } },
    })
  })
})

describe('withAverageRating', () => {
  it('averages the review ratings and keeps the other fields', () => {
    const result = withAverageRating({ id: 'l1', reviews: [{ rating: 5 }, { rating: 4 }] })

    expect(result).toEqual({
      id: 'l1',
      reviews: [{ rating: 5 }, { rating: 4 }],
      averageRating: 4.5,
    })
  })

  it('is 0 without reviews', () => {
    expect(withAverageRating({ id: 'l1', reviews: [] }).averageRating).toBe(0)
    expect(withAverageRating({ id: 'l2' }).averageRating).toBe(0)
    expect(withAverageRating({ id: 'l3', reviews: null }).averageRating).toBe(0)
  })

  it('summarizes checkIns into freshness and strips raw checkIns', () => {
    const now = new Date()
    const result = withLocationDetail(
      {
        id: 'l1',
        reviews: [],
        checkIns: [{ status: 'CONFIRMED', reason: null, updatedAt: now, userId: 'u1' }],
      },
      'u1'
    )

    expect('checkIns' in result).toBe(false)
    expect(result.freshness.confirmedCount).toBe(1)
    expect(result.freshness.userCheckIn?.status).toBe('CONFIRMED')
  })
})
