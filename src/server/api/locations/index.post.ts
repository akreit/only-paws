import { type BoardingServiceType, BoardingSetupType, LocationType } from '@prisma/client'
import {
  coarsenHomeBoardingCoordinates,
  isBoardingServiceType,
  isBoardingSetupType,
  parseLocationInstagram,
  sanitizeHttpUrl,
} from '#shared/utils/boarding'

const LOCATION_TYPES: string[] = Object.values(LocationType)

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
    instagramHandle,
    hours,
    leashRequired,
    breedRestrictions,
    offLeashArea,
    amenities,
    boardingSetupType,
    boardingServiceType,
    boardingCageFree,
    boardingOvernightStaff,
    coveredSeating,
    largeDogsWelcome,
    hasTimeRestrictions,
    timeRestrictionsNote,
  } = body

  // Validate required fields
  if (!name || !type || !address || latitude === undefined || longitude === undefined) {
    throw createError({
      statusCode: 400,
      message: 'Missing required fields',
    })
  }

  if (typeof type !== 'string' || !LOCATION_TYPES.includes(type)) {
    throw createError({
      statusCode: 400,
      message: 'Invalid location type',
    })
  }

  const parsedLat = typeof latitude === 'number' ? latitude : parseFloat(latitude)
  const parsedLng = typeof longitude === 'number' ? longitude : parseFloat(longitude)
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
  const normalizedGooglePlaceId =
    !isHomeBoarding && typeof googlePlaceId === 'string' && googlePlaceId.trim().length > 0
      ? googlePlaceId.trim()
      : undefined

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
      name,
      type: type as LocationType,
      description,
      address,
      latitude: coords.latitude,
      longitude: coords.longitude,
      website: websiteResult.value,
      phone,
      instagramHandle: instagramResult.value,
      hours,
      leashRequired,
      breedRestrictions,
      offLeashArea,
      amenities: amenities ? JSON.stringify(amenities) : null,
      boardingSetupType: validatedSetupType,
      boardingServiceType: validatedServiceType,
      boardingCageFree: validatedCageFree,
      boardingOvernightStaff: validatedOvernightStaff,
      ...dealbreakers.data,
      createdById: dbUser.id,
    },
    include: locationInclude,
  })

  return withLocationDetail(location, dbUser.id)
})
