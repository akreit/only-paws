import type { LookingFor, PeopleCardUser } from './user'
import type { DogProfile } from './dog'
import type { ChatRequestAction, ChatRequestStatus } from '../../../shared/utils/chat-requests'

export type { ChatRequestAction, ChatRequestStatus }

export interface PublicPerson extends PeopleCardUser {
  /** Bucketed distance such as "~3 km"; never precise */
  distanceLabel: string
  lookingFor: LookingFor[]
  /** Visible only because the owner is discoverable; oldest first */
  dogs: DogProfile[]
}

export interface PeopleFilters {
  radius?: number
  area?: string
  breed?: string
  lookingFor?: string[]
  hasDog?: boolean
  page?: number
  pageSize?: number
}

export interface PeopleSearchResponse {
  people: PublicPerson[]
  page: number
  pageSize: number
  total: number
  hasMore: boolean
}

export interface PeopleSettingsInput {
  discoverable?: boolean
  dismissDiscoverablePrompt?: boolean
  latitude?: number
  longitude?: number
}

export interface PeopleSettings {
  discoverable: boolean
  discoverablePromptDismissed: boolean
  hasApproxLocation: boolean
  approxLocationUpdatedAt: string | null
}

export interface ChatRequestItem {
  id: string
  senderId: string
  recipientId: string
  message: string | null
  status: ChatRequestStatus
  createdAt: string
  updatedAt: string
  otherUser: PeopleCardUser
}

export interface ChatRequestsResponse {
  incoming: ChatRequestItem[]
  outgoing: ChatRequestItem[]
}

export interface PersonProfileResponse {
  person: PeopleCardUser
  canRequestChat: boolean
  chatRequest: ChatRequestItem | null
}
