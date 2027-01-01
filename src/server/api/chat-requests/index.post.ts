function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'
  )
}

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

  const pairKey = chatRequestPairKey(me.id, recipient.id)

  let created
  try {
    created = await withDatabaseErrorHandling(() =>
      prisma.$transaction(async (tx) => {
        // Serialize this sender's requests so concurrent posts cannot both pass the hourly count
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${me.id} FOR UPDATE`

        // DB-backed hourly limit so it holds across serverless instances
        const windowStart = new Date(Date.now() - CHAT_REQUEST_WINDOW_MS)
        const recent = await tx.chatRequest.findMany({
          where: { senderId: me.id, createdAt: { gte: windowStart } },
          select: { createdAt: true },
          orderBy: { createdAt: 'asc' },
          take: CHAT_REQUEST_HOURLY_LIMIT,
        })
        if (recent.length >= CHAT_REQUEST_HOURLY_LIMIT) {
          const oldest = recent[0]
          const retryAt = new Date(
            (oldest?.createdAt ?? windowStart).getTime() + CHAT_REQUEST_WINDOW_MS
          )
          throwRateLimited(
            event,
            `Too many chat requests. Try again after ${retryAt.toISOString()}`,
            retryAt
          )
        }

        const existing = await tx.chatRequest.findUnique({ where: { pairKey } })
        if (existing) {
          throw createError({
            statusCode: 409,
            message: 'A chat request already exists between you and this person',
          })
        }

        return tx.chatRequest.create({
          data: {
            senderId: me.id,
            recipientId: recipient.id,
            pairKey,
            message: parsedMessage.value,
          },
        })
      })
    )
  } catch (error) {
    // Concurrent A→B / B→A or duplicate same-direction inserts hit the unique pairKey
    if (isUniqueViolation(error)) {
      throw createError({
        statusCode: 409,
        message: 'A chat request already exists between you and this person',
      })
    }
    throw error
  }

  const { pairKey: _pairKey, ...safe } = created
  return {
    ...safe,
    otherUser: toPeopleCard(recipient),
  }
})
