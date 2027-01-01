import type {
  LostDogState,
  OwnerLostDogPost,
  PublicLostDogPost,
} from '../../../shared/utils/lost-dogs'

export type { LostDogState, OwnerLostDogPost, PublicLostDogPost }

/** `GET /api/lost-dogs/[id]` */
export interface LostDogPageData extends PublicLostDogPost {
  isOwner: boolean
}

export interface LostDogPostInput {
  dogName: string
  photoUrls: string[]
  latitude: number
  longitude: number
  areaLabel: string
  lastSeenAt: string
  description: string | null
  contactPhone: string
  showPhone: boolean
  offerWhatsApp: boolean
}

export interface LostDogBounds {
  north: number
  south: number
  east: number
  west: number
}
