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

    return prisma.location.update({
      where: { id },
      data: parsed.data,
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
