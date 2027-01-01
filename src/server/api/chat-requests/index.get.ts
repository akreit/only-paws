export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)

  // Exclude requests where the other user turned off discoverability
  const [incomingRows, outgoingRows] = await withDatabaseErrorHandling(() =>
    Promise.all([
      prisma.chatRequest.findMany({
        where: {
          recipientId: me.id,
          sender: { discoverable: true },
        },
        include: {
          sender: { select: PEOPLE_CARD_SELECT },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.chatRequest.findMany({
        where: {
          senderId: me.id,
          recipient: { discoverable: true },
        },
        include: {
          recipient: { select: PEOPLE_CARD_SELECT },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ])
  )

  return {
    incoming: incomingRows.map(({ sender, ...req }) => ({
      ...req,
      otherUser: toPeopleCard(sender),
    })),
    outgoing: outgoingRows.map(({ recipient, ...req }) => ({
      ...req,
      otherUser: toPeopleCard(recipient),
    })),
  }
})
