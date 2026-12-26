export default defineEventHandler(async (event) => {
  const dbUser = await requireDbUser(event)

  const locationInclude = {
    photos: true,
    reviews: {
      include: {
        author: { select: PUBLIC_USER_SELECT },
      },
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
  }

  const body = await readBody(event)
  const {
    googlePlaceId,
    name,
    type,
    description,
    address,
    latitude,
    longitude,
    website,
    phone,
    hours,
    leashRequired,
    breedRestrictions,
    offLeashArea,
    amenities,
    coveredSeating,
    largeDogsWelcome,
    hasTimeRestrictions,
    timeRestrictionsNote,
  } = body

  const normalizedGooglePlaceId =
    typeof googlePlaceId === 'string' && googlePlaceId.trim().length > 0
      ? googlePlaceId.trim()
      : undefined

  // Validate required fields
  if (!name || !type || !address || latitude === undefined || longitude === undefined) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields',
    })
  }

  const dealbreakers = parseDealbreakerFields({
    coveredSeating,
    largeDogsWelcome,
    hasTimeRestrictions,
    timeRestrictionsNote,
  })
  if ('error' in dealbreakers) {
    throw createError({
      statusCode: 400,
      message: dealbreakers.error,
    })
  }
  if (dealbreakers.data.timeRestrictionsNote && dealbreakers.data.hasTimeRestrictions !== true) {
    throw createError({
      statusCode: 400,
      message: 'timeRestrictionsNote can only be set when hasTimeRestrictions is true',
    })
  }

  if (normalizedGooglePlaceId) {
    const existingLocation = await prisma.location.findUnique({
      where: { googlePlaceId: normalizedGooglePlaceId },
      include: locationInclude,
    })

    if (existingLocation) {
      return withLocationDetail(existingLocation, dbUser.id)
    }
  }

  // Create location
  const location = await prisma.location.create({
    data: {
      googlePlaceId: normalizedGooglePlaceId,
      name,
      type,
      description,
      address,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      website,
      phone,
      hours,
      leashRequired,
      breedRestrictions,
      offLeashArea,
      amenities: amenities ? JSON.stringify(amenities) : null,
      ...dealbreakers.data,
      createdById: dbUser.id,
    },
    include: locationInclude,
  })

  return withLocationDetail(location, dbUser.id)
})
