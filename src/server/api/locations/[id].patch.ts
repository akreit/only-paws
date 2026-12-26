import { BoardingSetupType, LocationType } from '@prisma/client'
import { coarsenHomeBoardingCoordinates } from '#shared/utils/boarding'

export default defineEventHandler(async (event) => {
  await requireDbUser(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Location ID is required',
    })
  }

  const parsed = parseLocationUpdate(await readBody(event))

  if ('error' in parsed) {
    throw createError({
      statusCode: 400,
      message: parsed.error,
    })
  }

  const location = await withDatabaseErrorHandling(async () => {
    const existing = await prisma.location.findUnique({ where: { id } })

    if (!existing) {
      return null
    }

    const updateData = { ...parsed.data }
    const effectiveType = updateData.type ?? existing.type

    if (effectiveType !== LocationType.DAYCARE_BOARDING) {
      const hasBoardingUpdate =
        'boardingSetupType' in updateData ||
        'boardingServiceType' in updateData ||
        'boardingCageFree' in updateData ||
        'boardingOvernightStaff' in updateData

      if (existing.type === LocationType.DAYCARE_BOARDING || hasBoardingUpdate) {
        updateData.boardingSetupType = null
        updateData.boardingServiceType = null
        updateData.boardingCageFree = null
        updateData.boardingOvernightStaff = null
      }
    } else if (
      updateData.boardingSetupType === BoardingSetupType.HOME_BOARDING &&
      typeof existing.latitude === 'number' &&
      typeof existing.longitude === 'number'
    ) {
      const coords = coarsenHomeBoardingCoordinates(existing.latitude, existing.longitude)
      updateData.latitude = coords.latitude
      updateData.longitude = coords.longitude
    }

    return prisma.location.update({
      where: { id },
      data: updateData,
      include: LOCATION_DETAIL_INCLUDE,
    })
  })

  if (!location) {
    throw createError({
      statusCode: 404,
      message: 'Location not found',
    })
  }

  return withAverageRating(location)
})
