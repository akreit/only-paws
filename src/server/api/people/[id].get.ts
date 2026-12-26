export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const id = getRouterParam(event, 'id')?.trim()

  if (!id) {
    throw createError({ statusCode: 400, message: 'Person ID is required' })
  }

  const target = await withDatabaseErrorHandling(() =>
    prisma.user.findUnique({
      where: { id },
      select: PEOPLE_CARD_SELECT,
    })
  )

  // Users with the toggle off cannot be found or contacted by other users
  if (!target || (target.id !== me.id && !target.discoverable)) {
    throw createError({ statusCode: 404, message: 'Person not found' })
  }

  if (target.id === me.id) {
    return {
      person: target,
      canRequestChat: false,
      chatRequest: null,
    }
  }

  const existingRequest = await withDatabaseErrorHandling(() =>
    prisma.chatRequest.findFirst({
      where: {
        OR: [
          { senderId: me.id, recipientId: target.id },
          { senderId: target.id, recipientId: me.id },
        ],
      },
    })
  )

  return {
    person: target,
    canRequestChat: Boolean(me.discoverable && target.discoverable && !existingRequest),
    chatRequest: existingRequest
      ? {
          id: existingRequest.id,
          senderId: existingRequest.senderId,
          recipientId: existingRequest.recipientId,
          message: existingRequest.message,
          status: existingRequest.status,
          createdAt: existingRequest.createdAt,
          updatedAt: existingRequest.updatedAt,
          otherUser: target,
        }
      : null,
  }
})
