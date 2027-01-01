import type {
  DogCompatibilityBadge,
  DogCompatibilityFacts,
  DogFactField,
  DogFields,
  DogMeetingStyle,
  DogPlayStyle,
  DogSex,
  DogSexPreference,
  DogSize,
  DogSizePreference,
} from '../../../shared/utils/dogs'

export type {
  DogCompatibilityBadge,
  DogCompatibilityFacts,
  DogFactField,
  DogFields,
  DogMeetingStyle,
  DogPlayStyle,
  DogSex,
  DogSexPreference,
  DogSize,
  DogSizePreference,
}

/**
 * A dog as shown on its owner's profile and people card. Dogs have no location of their
 * own, and the Cloudinary public id is never included.
 */
export interface DogProfile extends DogCompatibilityFacts {
  id: string
  name: string
  photoUrl: string | null
  breed: string | null
  sex: DogSex | null
  size: DogSize | null
  birthYear: number | null
}

/** Photo fields accepted by POST /api/dogs and PATCH /api/dogs/[id] */
export interface DogPhotoInput {
  /** Cloudinary public id inside `only-paws/users/<userId>/`; `null` removes the photo */
  photoPublicId?: string | null
  photoFormat?: string
  clearPhoto?: boolean
}

/** Body for POST /api/dogs */
export type DogInput = DogFields & DogPhotoInput

/** Body for PATCH /api/dogs/[id] */
export type DogUpdateInput = Partial<DogFields> & DogPhotoInput
