import type { Review } from './review'
import type { Photo } from './photo'
import type { FreshnessSummary, TurnedAwayReasonValue } from '../../../shared/utils/freshness'
export type { FreshnessSummary, TurnedAwayReasonValue }

export enum LocationType {
  RESTAURANT = 'RESTAURANT',
  PARK = 'PARK',
  STORE = 'STORE',
  HOTEL = 'HOTEL',
  BEACH = 'BEACH',
  CAFE = 'CAFE',
  BAR = 'BAR',
  TRAINING_CENTER = 'TRAINING_CENTER',
  GROOMER = 'GROOMER',
  VETERINARIAN = 'VETERINARIAN',
  WALKING_STRETCH = 'WALKING_STRETCH',
  OTHER = 'OTHER',
}

export enum BestTimeOfDay {
  EARLY_MORNING = 'EARLY_MORNING',
  DAYTIME = 'DAYTIME',
  EVENING = 'EVENING',
  ANYTIME = 'ANYTIME',
}

export interface Location {
  id: string
  googlePlaceId?: string
  name: string
  type: LocationType
  description?: string
  address: string
  latitude: number
  longitude: number
  website?: string
  phone?: string
  hours?: string
  leashRequired?: boolean
  breedRestrictions?: string
  offLeashArea?: boolean
  amenities?: string
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: BestTimeOfDay | null
  coveredSeating?: boolean | null
  largeDogsWelcome?: boolean | null
  hasTimeRestrictions?: boolean | null
  timeRestrictionsNote?: string | null
  createdById: string
  createdAt: Date
  updatedAt: Date
  reviews?: Review[]
  photos?: Photo[]
  _count?: {
    reviews: number
    photos: number
    favorites: number
  }
  averageRating?: number
  freshness?: FreshnessSummary
}

export interface CreateLocationInput {
  googlePlaceId?: string
  name: string
  type: LocationType
  description?: string
  address: string
  latitude: number
  longitude: number
  website?: string
  phone?: string
  hours?: string
  leashRequired?: boolean
  breedRestrictions?: string
  offLeashArea?: boolean
  amenities?: string[]
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: BestTimeOfDay | null
  coveredSeating?: boolean | null
  largeDogsWelcome?: boolean | null
  hasTimeRestrictions?: boolean | null
  timeRestrictionsNote?: string | null
}

export interface GooglePlaceDetails {
  placeId: string
  name: string
  address: string
  latitude: number
  longitude: number
  website?: string
  phone?: string
  rating?: number
  userRatingCount?: number
  openingHours?: string[]
  googleMapsUrl?: string
  types: string[]
}

/** Fields editable through PATCH /api/locations/[id]; `null` clears a feature. */
export interface UpdateLocationInput {
  type?: LocationType
  leashRequired?: boolean | null
  offLeashArea?: boolean | null
  breedRestrictions?: string | null
  amenities?: string[] | null
  sidewalkLowTraffic?: boolean | null
  shadedWellLit?: boolean | null
  bestTimeOfDay?: BestTimeOfDay | null
  coveredSeating?: boolean | null
  largeDogsWelcome?: boolean | null
  hasTimeRestrictions?: boolean | null
  timeRestrictionsNote?: string | null
}

export interface LocationFilters {
  type?: LocationType
  search?: string
  latitude?: number
  longitude?: number
  radiusKm?: number
}
