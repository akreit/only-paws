export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const body = await readBody(event)

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw createError({ statusCode: 400, message: 'Body must be an object' })
  }

  const { recipientId, message } = body as Record<string, unknown>

  if (typeof recipientId !== 'string' || !recipientId.trim()) {
    throw createError({ statusCode: 400, message: 'recipientId is required' })
  }

  const targetId = recipientId.trim()
  if (targetId === me.id) {
    throw createError({ statusCode: 400, message: 'You cannot send a chat request to yourself' })
  }

  const parsedMessage = validateChatRequestMessage(message)
  if (!parsedMessage.ok) {
    throw createError({ statusCode: 400, message: parsedMessage.error })
  }

  // Gate: both users must have the discoverable toggle on
  if (!me.discoverable) {
    throw createError({
      statusCode: 403,
      message: 'Turn on "Open to meeting other owners" in your profile before requesting to chat',
    })
  }

  const recipient = await withDatabaseErrorHandling(() =>
    prisma.user.findUnique({
      where: { id: targetId },
      select: PEOPLE_CARD_SELECT,
    })
  )

  // Users with toggle off cannot be found or contacted
  if (!recipient || !recipient.discoverable) {
    throw createError({ statusCode: 404, message: 'Person not found' })
  }

  const existing = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.findFirst({
      where: {
        OR: [
          { senderId: me.id, recipientId: recipient.id },
          { senderId: recipient.id, recipientId: me.id },
        ],
      },
    })
  )

  if (existing) {
    throw createError({
      statusCode: 409,
      message: 'A chat request already exists between you and this person',
    })
  }

  const created = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.create({
      data: {
        senderId: me.id,
        recipientId: recipient.id,
        message: parsedMessage.value,
      },
    })
  )

  return {
    ...created,
    otherUser: recipient,
  }
})
