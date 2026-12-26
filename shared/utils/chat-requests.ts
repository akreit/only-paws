export const CHAT_REQUEST_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED'] as const
export type ChatRequestStatus = (typeof CHAT_REQUEST_STATUSES)[number]

export const CHAT_REQUEST_ACTIONS = ['ACCEPTED', 'DECLINED'] as const
export type ChatRequestAction = (typeof CHAT_REQUEST_ACTIONS)[number]

export const MAX_CHAT_REQUEST_MESSAGE_LENGTH = 300

/** Validates the optional short intro note attached to a request-to-chat. */
export function validateChatRequestMessage(
  input: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (input === undefined || input === null) {
    return { ok: true, value: null }
  }
  if (typeof input !== 'string') {
    return { ok: false, error: 'Message must be a string' }
  }
  const trimmed = input.trim()
  if (trimmed === '') {
    return { ok: true, value: null }
  }
  if (Array.from(trimmed).length > MAX_CHAT_REQUEST_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `Message must be at most ${MAX_CHAT_REQUEST_MESSAGE_LENGTH} characters`,
    }
  }
  return { ok: true, value: trimmed }
}

/** Validates an incoming status transition for a pending chat request. */
export function validateChatRequestAction(
  input: unknown
): { ok: true; value: ChatRequestAction } | { ok: false; error: string } {
  if (typeof input !== 'string' || !(CHAT_REQUEST_ACTIONS as readonly string[]).includes(input)) {
    return {
      ok: false,
      error: `status must be one of: ${CHAT_REQUEST_ACTIONS.join(', ')}`,
    }
  }
  return { ok: true, value: input as ChatRequestAction }
}

/** Chat requests one user may send per rolling hour. */
export const CHAT_REQUEST_HOURLY_LIMIT = 20
export const CHAT_REQUEST_WINDOW_MS = 60 * 60 * 1000

/** Canonical key for an unordered pair of users, identical for A→B and B→A. */
export function chatRequestPairKey(userAId: string, userBId: string): string {
  return userAId < userBId ? `${userAId}:${userBId}` : `${userBId}:${userAId}`
}
