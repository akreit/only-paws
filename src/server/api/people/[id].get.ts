export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const id = getRouterParam(event, 'id')?.trim()

  if (!id) {
    throw createError({ statusCode: 400, message: 'Person ID is required' })
  }

  const target = await withDatabaseErrorHandling(() =>
    prisma.user.findUnique({
      where: { id },
      select: { ...PEOPLE_CARD_SELECT, instagramHandle: true },
    })
  )

  // Users with the toggle off cannot be found or contacted by other users
  if (!target || (target.id !== me.id && !target.discoverable)) {
    throw createError({ statusCode: 404, message: 'Person not found' })
  }

  // Instagram is contact info: only shared once a chat request between the two is accepted
  const { instagramHandle, ...rest } = target
  const personCard = toPeopleCard(rest)

  if (target.id === me.id) {
    return {
      person: personCard,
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

  const person =
    existingRequest?.status === 'ACCEPTED' ? { ...personCard, instagramHandle } : personCard

  return {
    person,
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
          otherUser: person,
        }
      : null,
  }
})
