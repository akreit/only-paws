import { toPublicLostDogPost } from '#shared/utils/lost-dogs'

const MAX_RESULTS = 200
// Public and never carries phone numbers: let the CDN serve it briefly. No
// stale-while-revalidate, so found or expired pins disappear within seconds
const LIST_CACHE_CONTROL = 'public, max-age=0, s-maxage=10'

function parseBound(value: unknown, limit: number): number | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? parsed : null
}

/** Active lost-dog posts for the map layer, optionally limited to the visible bounds. */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const now = new Date()

  const north = parseBound(query.north, 90)
  const south = parseBound(query.south, 90)
  const east = parseBound(query.east, 180)
  const west = parseBound(query.west, 180)

  const where: Record<string, unknown> = activeLostDogWhere(now)
  if (north !== null && south !== null && east !== null && west !== null) {
    if (south > north) {
      throw createError({ statusCode: 400, message: 'south must not be greater than north' })
    }
    where.latitude = { gte: south, lte: north }
    if (west <= east) {
      where.longitude = { gte: west, lte: east }
    } else {
      // Viewport crosses the antimeridian
      where.OR = [{ longitude: { gte: west } }, { longitude: { lte: east } }]
    }
  }

  const posts = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.findMany({
      where,
      orderBy: { lastSeenAt: 'desc' },
      take: MAX_RESULTS,
    })
  )

  setResponseHeader(event, 'Cache-Control', LIST_CACHE_CONTROL)
  // The map never needs a phone number; strip it even for active posts
  return posts.map((post) => ({ ...toPublicLostDogPost(post, now), contactPhone: null }))
})
