export default defineEventHandler(async (event) => {
  const dbUser = await requireDbUser(event)
  const locationId = getRouterParam(event, 'id')

  if (!locationId) {
    throw createError({
      statusCode: 400,
      message: 'Location ID is required',
    })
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

  const deleted = await withDatabaseErrorHandling(() =>
    prisma.placeCheckIn.deleteMany({
      where: {
        locationId,
        userId: dbUser.id,
      },
    })
  )

  const checkIns = await withDatabaseErrorHandling(() =>
    prisma.placeCheckIn.findMany({
      where: { locationId },
      select: CHECK_IN_SUMMARY_SELECT,
    })
  )

  return {
    deleted: deleted.count > 0,
    freshness: summarizeFreshness(checkIns, dbUser.id),
  }
})
