import { LocationType } from '@prisma/client'

export default defineEventHandler(async (event) => {
  const dbUser = await requireDbUser(event)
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

    const effectiveHasRestrictions =
      parsed.data.hasTimeRestrictions !== undefined
        ? parsed.data.hasTimeRestrictions
        : existing.hasTimeRestrictions

    if (parsed.data.timeRestrictionsNote && effectiveHasRestrictions !== true) {
      throw createError({
        statusCode: 400,
        message: 'timeRestrictionsNote can only be set when hasTimeRestrictions is true',
      })
    }

    const updateData = { ...parsed.data }
    const effectiveType = updateData.type ?? existing.type
    if (effectiveType !== LocationType.WALKING_STRETCH) {
      const hasWalkingInput =
        updateData.sidewalkLowTraffic !== undefined ||
        updateData.shadedWellLit !== undefined ||
        updateData.bestTimeOfDay !== undefined
      if (hasWalkingInput || existing.type === LocationType.WALKING_STRETCH) {
        updateData.sidewalkLowTraffic = null
        updateData.shadedWellLit = null
        updateData.bestTimeOfDay = null
      }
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

  return withLocationDetail(location, dbUser.id)
})
