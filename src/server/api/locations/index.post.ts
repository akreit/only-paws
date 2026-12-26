import { LocationType, type BestTimeOfDay } from '@prisma/client'

const VALID_LOCATION_TYPES: readonly string[] = Object.values(LocationType)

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
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields',
    })
  }

  const input = body as Record<string, unknown>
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
  } = input

  // Validate required fields
  if (!name || !type || !address || latitude === undefined || longitude === undefined) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields',
    })
  }

  if (typeof name !== 'string' || typeof address !== 'string' || typeof type !== 'string') {
    throw createError({
      statusCode: 400,
      message: 'Invalid required field types',
    })
  }

  const trimmedName = name.trim()
  const trimmedAddress = address.trim()

  if (!trimmedName || !trimmedAddress) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields',
    })
  }

  if (trimmedName.length > MAX_LOCATION_NAME_LENGTH) {
    throw createError({
      statusCode: 400,
      message: `Name must be at most ${MAX_LOCATION_NAME_LENGTH} characters`,
    })
  }

  if (trimmedAddress.length > MAX_LOCATION_ADDRESS_LENGTH) {
    throw createError({
      statusCode: 400,
      message: `Address must be at most ${MAX_LOCATION_ADDRESS_LENGTH} characters`,
    })
  }

  if (!VALID_LOCATION_TYPES.includes(type)) {
    throw createError({
      statusCode: 400,
      message: 'Invalid location type',
    })
  }

  const locationType = type as LocationType
  const parsedLat = typeof latitude === 'number' ? latitude : parseFloat(String(latitude))
  const parsedLng = typeof longitude === 'number' ? longitude : parseFloat(String(longitude))

  if (
    !Number.isFinite(parsedLat) ||
    !Number.isFinite(parsedLng) ||
    parsedLat < -90 ||
    parsedLat > 90 ||
    parsedLng < -180 ||
    parsedLng > 180
  ) {
    throw createError({
      statusCode: 400,
      message: 'Invalid coordinates',
    })
  }

  let normalizedDescription: string | null | undefined = undefined
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') {
      throw createError({
        statusCode: 400,
        message: 'Description must be a string',
      })
    }
    const trimmedDesc = description.trim()
    if (trimmedDesc.length > MAX_LOCATION_DESCRIPTION_LENGTH) {
      throw createError({
        statusCode: 400,
        message: `Description must be at most ${MAX_LOCATION_DESCRIPTION_LENGTH} characters`,
      })
    }
    normalizedDescription = trimmedDesc || null
  }

  const isWalkingStretch = locationType === LocationType.WALKING_STRETCH
  const normalizedGooglePlaceId =
    !isWalkingStretch && typeof googlePlaceId === 'string' && googlePlaceId.trim().length > 0
      ? googlePlaceId.trim()
      : undefined

  let sidewalkLowTraffic: boolean | null = null
  let shadedWellLit: boolean | null = null
  let bestTimeOfDay: BestTimeOfDay | null = null

  if (isWalkingStretch) {
    const walkingParsed = parseWalkingStretchAttributes(input)
    if ('error' in walkingParsed) {
      throw createError({
        statusCode: 400,
        message: walkingParsed.error,
      })
    }
    sidewalkLowTraffic = walkingParsed.data.sidewalkLowTraffic ?? null
    shadedWellLit = walkingParsed.data.shadedWellLit ?? null
    bestTimeOfDay = (walkingParsed.data.bestTimeOfDay as BestTimeOfDay | null | undefined) ?? null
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
      name: trimmedName,
      type: locationType,
      description: normalizedDescription,
      address: trimmedAddress,
      latitude: parsedLat,
      longitude: parsedLng,
      website: typeof website === 'string' ? website : null,
      phone: typeof phone === 'string' ? phone : null,
      hours: typeof hours === 'string' ? hours : null,
      leashRequired: typeof leashRequired === 'boolean' ? leashRequired : null,
      breedRestrictions: typeof breedRestrictions === 'string' ? breedRestrictions : null,
      offLeashArea: typeof offLeashArea === 'boolean' ? offLeashArea : null,
      amenities: amenities ? JSON.stringify(amenities) : null,
      sidewalkLowTraffic,
      shadedWellLit,
      bestTimeOfDay,
      ...dealbreakers.data,
      createdById: dbUser.id,
    },
    include: locationInclude,
  })

  return withLocationDetail(location, dbUser.id)
})
