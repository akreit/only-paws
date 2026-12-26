import { describe, expect, it } from 'vitest'
import {
  MAX_CHAT_REQUEST_MESSAGE_LENGTH,
  validateChatRequestAction,
  validateChatRequestMessage,
} from '#shared/utils/chat-requests'

describe('validateChatRequestMessage', () => {
  it('accepts omitted, null, or blank messages as null', () => {
    expect(validateChatRequestMessage(undefined)).toEqual({ ok: true, value: null })
    expect(validateChatRequestMessage(null)).toEqual({ ok: true, value: null })
    expect(validateChatRequestMessage('   ')).toEqual({ ok: true, value: null })
  })

  it('trims valid messages', () => {
    expect(validateChatRequestMessage('  Hi, morning walks at 6am?  ')).toEqual({
      ok: true,
      value: 'Hi, morning walks at 6am?',
    })
  })

  it('rejects non-strings and messages exceeding max length', () => {
    expect(validateChatRequestMessage(123)).toMatchObject({ ok: false })
    expect(
      validateChatRequestMessage('a'.repeat(MAX_CHAT_REQUEST_MESSAGE_LENGTH + 1))
    ).toMatchObject({
      ok: false,
    })
    expect(validateChatRequestMessage('🐾'.repeat(MAX_CHAT_REQUEST_MESSAGE_LENGTH))).toEqual({
      ok: true,
      value: '🐾'.repeat(MAX_CHAT_REQUEST_MESSAGE_LENGTH),
    })
  })
})

describe('validateChatRequestAction', () => {
  it('accepts ACCEPTED and DECLINED only', () => {
    expect(validateChatRequestAction('ACCEPTED')).toEqual({ ok: true, value: 'ACCEPTED' })
    expect(validateChatRequestAction('DECLINED')).toEqual({ ok: true, value: 'DECLINED' })
    expect(validateChatRequestAction('PENDING')).toMatchObject({ ok: false })
    expect(validateChatRequestAction('other')).toMatchObject({ ok: false })
    expect(validateChatRequestAction(null)).toMatchObject({ ok: false })
  })
})
