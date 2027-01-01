export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const id = getRouterParam(event, 'id')?.trim()

  if (!id) {
    throw createError({ statusCode: 400, message: 'Chat request ID is required' })
  }

  const body = await readBody(event)
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw createError({ statusCode: 400, message: 'Body must be an object' })
  }

  const parsedAction = validateChatRequestAction((body as Record<string, unknown>).status)
  if (!parsedAction.ok) {
    throw createError({ statusCode: 400, message: parsedAction.error })
  }

  const existing = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.findUnique({
      where: { id },
      include: {
        sender: { select: { ...PEOPLE_CARD_SELECT, instagramHandle: true } },
      },
    })
  )

  // Non-recipients (including strangers) get 404 so request IDs are not leaked
  if (!existing || existing.recipientId !== me.id) {
    throw createError({ statusCode: 404, message: 'Chat request not found' })
  }

  if (existing.status !== 'PENDING') {
    throw createError({
      statusCode: 409,
      message: 'Chat request has already been resolved',
    })
  }

  // Accepting requires both users to still have the toggle on
  if (parsedAction.value === 'ACCEPTED' && (!me.discoverable || !existing.sender.discoverable)) {
    throw createError({
      statusCode: 403,
      message: 'Both users must be open to meeting other owners to accept a chat request',
    })
  }

  const result = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.updateMany({
      where: { id, recipientId: me.id, status: 'PENDING' },
      data: { status: parsedAction.value },
    })
  )

  if (result.count === 0) {
    const mine = await withDatabaseErrorHandling(() =>
      prisma.chatRequest.findFirst({
        where: { id, recipientId: me.id },
        select: { id: true },
      })
    )
    if (mine) {
      throw createError({
        statusCode: 409,
        message: 'Chat request has already been resolved',
      })
    }
    throw createError({ statusCode: 404, message: 'Chat request not found' })
  }

  const updated = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.findUnique({ where: { id } })
  )
  if (!updated) {
    throw createError({ statusCode: 404, message: 'Chat request not found' })
  }

  const { instagramHandle, ...sender } = existing.sender
  const senderCard = toPeopleCard(sender)
  const { pairKey: _pairKey, ...safe } = updated
  return {
    ...safe,
    otherUser: updated.status === 'ACCEPTED' ? { ...senderCard, instagramHandle } : senderCard,
  }
})
