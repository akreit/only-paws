import type { Location, LocationType } from '~/types'

export function createMockLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 'test-location-1',
    name: 'Test Dog Park',
    type: 'PARK' as LocationType,
    description: 'A great place for dogs',
    address: '123 Test Street, Test City, TC 12345',
    latitude: 40.7128,
    longitude: -74.006,
    website: 'https://example.com',
    phone: '+1 555-123-4567',
    hours: '6:00 AM - 10:00 PM',
    leashRequired: false,
    breedRestrictions: undefined,
    offLeashArea: true,
    amenities: JSON.stringify(['Water bowls', 'Waste bags']),
    createdById: 'test-user-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  }
}

export function createMockUser(overrides = {}) {
  return {
    id: 'test-user-1',
    clerkUserId: 'clerk_test_user_1',
    email: 'test@example.com',
    username: 'testuser',
    bio: 'Test user bio',
    avatarUrl: 'https://example.com/avatar.jpg',
    dogs: [],
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  }
}

/** A dog as returned with PUBLIC_DOG_SELECT (what the API sends to clients). */
export function createMockDog(overrides = {}) {
  return {
    id: 'test-dog-1',
    name: 'Bruno',
    photoUrl: null,
    breed: 'Indie',
    sex: 'MALE',
    size: 'LARGE',
    birthYear: 2020,
    getsAlongWith: 'NOT_SURE',
    fineWithSizes: 'NOT_SURE',
    playStyle: 'NOT_SURE',
    meetingNewDogs: 'NOT_SURE',
    ...overrides,
  } as const
}

export function createMockReview(overrides = {}) {
  return {
    id: 'test-review-1',
    rating: 5,
    comment: 'Great location!',
    locationId: 'test-location-1',
    authorId: 'test-user-1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  }
}

export function createMockPhoto(overrides = {}) {
  return {
    id: 'test-photo-1',
    url: 'https://res.cloudinary.com/test/image/upload/v1/test.jpg',
    caption: 'Test photo',
    publicId: 'test/photo1',
    locationId: 'test-location-1',
    uploaderId: 'test-user-1',
    createdAt: new Date('2024-01-01'),
    ...overrides,
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

/** A LostDogPost row as Prisma returns it (active unless overridden). */
export function createMockLostDogPost(overrides: Record<string, unknown> = {}) {
  const now = Date.now()
  return {
    id: 'lost-1',
    ownerId: 'owner-1',
    dogName: 'Biscuit',
    photoUrls: [
      'https://res.cloudinary.com/demo/image/upload/v1/biscuit.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/biscuit-2.jpg',
    ],
    latitude: 52.52,
    longitude: 13.405,
    areaLabel: 'Kreuzberg, Berlin',
    lastSeenAt: new Date(now - 2 * 60 * 60 * 1000),
    description: 'Red collar, scared. Please do not chase.',
    contactPhone: '+15551234567',
    showPhone: true,
    offerWhatsApp: true,
    status: 'LOST',
    foundAt: null,
    expiresAt: new Date(now + 20 * DAY_MS),
    createdAt: new Date(now - 10 * DAY_MS),
    updatedAt: new Date(now - DAY_MS),
    ...overrides,
  }
}
