import { toOwnerLostDogPost } from '#shared/utils/lost-dogs'

/** All of the signed-in user's alerts (active, found, expired) with their contact details. */
export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const now = new Date()

  const posts = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.findMany({
      where: { ownerId: me.id },
      orderBy: { createdAt: 'desc' },
    })
  )

  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return posts.map((post) => toOwnerLostDogPost(post, now))
})
