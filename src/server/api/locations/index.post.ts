import {
  type BoardingServiceType,
  BoardingSetupType,
  LocationType,
  type BestTimeOfDay,
} from '@prisma/client'
import {
  coarsenHomeBoardingCoordinates,
  isBoardingServiceType,
  isBoardingSetupType,
  parseLocationInstagram,
  sanitizeHttpUrl,
} from '#shared/utils/boarding'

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
    instagramHandle,
    boardingSetupType,
    boardingServiceType,
    boardingCageFree,
    boardingOvernightStaff,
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

  const websiteResult = sanitizeHttpUrl(website)
  if (!websiteResult.ok) {
    throw createError({
      statusCode: 400,
      message: 'Invalid website URL',
    })
  }

  const instagramResult = parseLocationInstagram(instagramHandle)
  if (!instagramResult.ok) {
    throw createError({
      statusCode: 400,
      message: 'Invalid Instagram handle or URL',
    })
  }

  const isBoarding = type === LocationType.DAYCARE_BOARDING

  let validatedSetupType: BoardingSetupType | null = null
  let validatedServiceType: BoardingServiceType | null = null
  let validatedCageFree: boolean | null = null
  let validatedOvernightStaff: boolean | null = null

  if (isBoarding) {
    if (boardingSetupType !== undefined && boardingSetupType !== null) {
      if (!isBoardingSetupType(boardingSetupType)) {
        throw createError({
          statusCode: 400,
          message: 'Invalid boarding setup type',
        })
      }
      validatedSetupType = boardingSetupType as BoardingSetupType
    }

    if (boardingServiceType !== undefined && boardingServiceType !== null) {
      if (!isBoardingServiceType(boardingServiceType)) {
        throw createError({
          statusCode: 400,
          message: 'Invalid boarding service type',
        })
      }
      validatedServiceType = boardingServiceType as BoardingServiceType
    }

    if (boardingCageFree !== undefined && boardingCageFree !== null) {
      if (typeof boardingCageFree !== 'boolean') {
        throw createError({
          statusCode: 400,
          message: 'boardingCageFree must be a boolean or null',
        })
      }
      validatedCageFree = boardingCageFree
    }

    if (boardingOvernightStaff !== undefined && boardingOvernightStaff !== null) {
      if (typeof boardingOvernightStaff !== 'boolean') {
        throw createError({
          statusCode: 400,
          message: 'boardingOvernightStaff must be a boolean or null',
        })
      }
      validatedOvernightStaff = boardingOvernightStaff
    }
  }

  const isHomeBoarding = isBoarding && validatedSetupType === BoardingSetupType.HOME_BOARDING

  // Home boarding listings never require or attach a Google Place ID and coarsen coordinates
  const isWalkingStretch = locationType === LocationType.WALKING_STRETCH
  const normalizedGooglePlaceId =
    !isWalkingStretch &&
    !isHomeBoarding &&
    typeof googlePlaceId === 'string' &&
    googlePlaceId.trim().length > 0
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

  const coords = isHomeBoarding
    ? coarsenHomeBoardingCoordinates(parsedLat, parsedLng)
    : { latitude: parsedLat, longitude: parsedLng }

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
      latitude: coords.latitude,
      longitude: coords.longitude,
      website: websiteResult.value,
      phone: typeof phone === 'string' ? phone : null,
      hours: typeof hours === 'string' ? hours : null,
      leashRequired: typeof leashRequired === 'boolean' ? leashRequired : null,
      breedRestrictions: typeof breedRestrictions === 'string' ? breedRestrictions : null,
      offLeashArea: typeof offLeashArea === 'boolean' ? offLeashArea : null,
      amenities: amenities ? JSON.stringify(amenities) : null,
      instagramHandle: instagramResult.value,
      boardingSetupType: validatedSetupType,
      boardingServiceType: validatedServiceType,
      boardingCageFree: validatedCageFree,
      boardingOvernightStaff: validatedOvernightStaff,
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
