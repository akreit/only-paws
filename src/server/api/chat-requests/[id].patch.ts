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
        sender: { select: PEOPLE_CARD_SELECT },
      },
    })
  )

  if (!existing) {
    throw createError({ statusCode: 404, message: 'Chat request not found' })
  }

  if (existing.recipientId !== me.id) {
    throw createError({
      statusCode: 403,
      message: 'Only the recipient can respond to a chat request',
    })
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

  const updated = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.update({
      where: { id },
      data: { status: parsedAction.value },
    })
  )

  return {
    ...updated,
    otherUser: existing.sender,
  }
})
