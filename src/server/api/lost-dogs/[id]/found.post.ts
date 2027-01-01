import { toOwnerLostDogPost } from '#shared/utils/lost-dogs'

export default defineEventHandler(async (event) => {
  const { post } = await requireOwnedLostDogPost(event)
  const now = new Date()

  if (post.status === 'FOUND') return toOwnerLostDogPost(post, now)

  const updated = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.update({
      where: { id: post.id },
      data: { status: 'FOUND', foundAt: now },
    })
  )

  return toOwnerLostDogPost(updated, now)
})
