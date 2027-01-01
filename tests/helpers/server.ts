import { vi } from 'vitest'
import { withDatabaseErrorHandling } from '../../src/server/utils/database'
import { getOptionalDbUser, requireDbUser, toCurrentUser } from '../../src/server/utils/user'
import {
  CHECK_IN_SUMMARY_SELECT,
  LOCATION_DETAIL_INCLUDE,
  LOCATION_LIST_INCLUDE,
  withAverageRating,
  withLocationDetail,
} from '../../src/server/utils/location'
import {
  enforcePeopleSearchLimit,
  throwRateLimited,
} from '../../src/server/utils/people-rate-limit'
import { PEOPLE_CARD_SELECT, PUBLIC_USER_SELECT } from '../../src/server/utils/public-user'
import { parseDealbreakerFields, parseLocationUpdate } from '../../src/server/utils/location-update'
import { parseReviewUpdate } from '../../src/server/utils/review-update'
import {
  activeLostDogWhere,
  assertLostDogCapacity,
  findLockedLostDogPost,
  lockLostDogOwner,
  parseLostDogInput,
  requireOwnedLostDogPost,
} from '../../src/server/utils/lost-dogs'

export function makeError(opts: { statusCode: number; message: string; data?: unknown }) {
  const err = new Error(opts.message) as Error & { statusCode: number; data?: unknown }
  err.statusCode = opts.statusCode
  err.data = opts.data
  return err
}

export function setupServerMocks() {
  const prisma = {
    location: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    review: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    favorite: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    placeCheckIn: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
    chatRequest: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    lostDogPost: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  }

  const useRuntimeConfig = vi.fn().mockReturnValue({ public: { cloudinaryCloudName: 'demo' } })
  const requireAuth = vi.fn()
  const getOptionalAuth = vi.fn().mockReturnValue(null)
  const getQuery = vi.fn().mockReturnValue({})
  const readBody = vi.fn().mockResolvedValue({})
  const getRouterParam = vi.fn()
  const createError = vi.fn(makeError)
  const setResponseHeader = vi.fn()
  const defineEventHandler = vi.fn((handler: (...args: unknown[]) => unknown) => handler)

  vi.stubGlobal('prisma', prisma)
  vi.stubGlobal('requireAuth', requireAuth)
  vi.stubGlobal('getOptionalAuth', getOptionalAuth)
  vi.stubGlobal('useRuntimeConfig', useRuntimeConfig)
  vi.stubGlobal('getQuery', getQuery)
  vi.stubGlobal('readBody', readBody)
  vi.stubGlobal('getRouterParam', getRouterParam)
  vi.stubGlobal('createError', createError)
  vi.stubGlobal('setResponseHeader', setResponseHeader)
  vi.stubGlobal('defineEventHandler', defineEventHandler)
  vi.stubGlobal('withDatabaseErrorHandling', withDatabaseErrorHandling)
  // Real implementation, driven by the mocked requireAuth/prisma
  vi.stubGlobal('requireDbUser', requireDbUser)
  vi.stubGlobal('getOptionalDbUser', getOptionalDbUser)
  vi.stubGlobal('enforcePeopleSearchLimit', enforcePeopleSearchLimit)
  vi.stubGlobal('throwRateLimited', throwRateLimited)
  vi.stubGlobal('toCurrentUser', toCurrentUser)
  vi.stubGlobal('PUBLIC_USER_SELECT', PUBLIC_USER_SELECT)
  vi.stubGlobal('PEOPLE_CARD_SELECT', PEOPLE_CARD_SELECT)
  vi.stubGlobal('CHECK_IN_SUMMARY_SELECT', CHECK_IN_SUMMARY_SELECT)
  vi.stubGlobal('LOCATION_LIST_INCLUDE', LOCATION_LIST_INCLUDE)
  vi.stubGlobal('LOCATION_DETAIL_INCLUDE', LOCATION_DETAIL_INCLUDE)
  vi.stubGlobal('withAverageRating', withAverageRating)
  vi.stubGlobal('withLocationDetail', withLocationDetail)
  vi.stubGlobal('parseDealbreakerFields', parseDealbreakerFields)
  vi.stubGlobal('parseLocationUpdate', parseLocationUpdate)
  vi.stubGlobal('parseReviewUpdate', parseReviewUpdate)
  vi.stubGlobal('activeLostDogWhere', activeLostDogWhere)
  vi.stubGlobal('assertLostDogCapacity', assertLostDogCapacity)
  vi.stubGlobal('lockLostDogOwner', lockLostDogOwner)
  vi.stubGlobal('findLockedLostDogPost', findLockedLostDogPost)
  vi.stubGlobal('parseLostDogInput', parseLostDogInput)
  vi.stubGlobal('requireOwnedLostDogPost', requireOwnedLostDogPost)

  return {
    prisma,
    requireAuth,
    getOptionalAuth,
    useRuntimeConfig,
    getQuery,
    readBody,
    getRouterParam,
    createError,
    setResponseHeader,
    defineEventHandler,
  }
}

export function createMockEvent() {
  return {} as unknown
}
