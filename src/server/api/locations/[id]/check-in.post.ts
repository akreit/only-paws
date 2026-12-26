import type { TurnedAwayReasonValue } from '../../../../../shared/utils/freshness'

function prismaErrorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code
  }
  return null
}

export default defineEventHandler(async (event) => {
  const dbUser = await requireDbUser(event)
  const locationId = getRouterParam(event, 'id')

  if (!locationId) {
    throw createError({
      statusCode: 400,
      message: 'Location ID is required',
    })
  }

  const body = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      message: 'Invalid check-in payload',
    })
  }

  const rawStatus = (body as Record<string, unknown>).status
  const rawReason = (body as Record<string, unknown>).reason

  if (!isPlaceCheckInStatus(rawStatus)) {
    throw createError({
      statusCode: 400,
      message: 'status must be CONFIRMED or TURNED_AWAY',
    })
  }

  let reason: TurnedAwayReasonValue | null = null
  if (rawStatus === 'TURNED_AWAY') {
    if (!isTurnedAwayReason(rawReason)) {
      throw createError({
        statusCode: 400,
        message: 'A valid reason is required when reporting turned away',
      })
    }
    reason = rawReason
  }

  const location = await withDatabaseErrorHandling(() =>
    prisma.location.findUnique({
      where: { id: locationId },
      select: { id: true },
    })
  )

  if (!location) {
    throw createError({
      statusCode: 404,
      message: 'Location not found',
    })
  }

  const saved = await withDatabaseErrorHandling(async () => {
    try {
      return await prisma.placeCheckIn.upsert({
        where: {
          locationId_userId: {
            locationId,
            userId: dbUser.id,
          },
        },
        create: {
          locationId,
          userId: dbUser.id,
          status: rawStatus,
          reason,
        },
        update: {
          status: rawStatus,
          reason,
        },
        select: CHECK_IN_SUMMARY_SELECT,
      })
    } catch (error) {
      const code = prismaErrorCode(error)
      if (code === 'P2003') {
        throw createError({ statusCode: 404, message: 'Location not found' })
      }
      if (code === 'P2002') {
        // Concurrent first-insert race: retry update on the unique pair
        return await prisma.placeCheckIn.update({
          where: {
            locationId_userId: {
              locationId,
              userId: dbUser.id,
            },
          },
          data: {
            status: rawStatus,
            reason,
          },
          select: CHECK_IN_SUMMARY_SELECT,
        })
      }
      throw error
    }
  })

  const checkIns = await withDatabaseErrorHandling(() =>
    prisma.placeCheckIn.findMany({
      where: { locationId },
      select: CHECK_IN_SUMMARY_SELECT,
    })
  )

  return {
    checkIn: {
      status: saved.status,
      reason: saved.reason,
      updatedAt:
        saved.updatedAt instanceof Date ? saved.updatedAt.toISOString() : String(saved.updatedAt),
    },
    freshness: summarizeFreshness(checkIns, dbUser.id),
  }
})
