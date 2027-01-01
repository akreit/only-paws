import { toOwnerLostDogPost } from '#shared/utils/lost-dogs'

export default defineEventHandler(async (event) => {
  const { me, post } = await requireOwnedLostDogPost(event)

  const { updated, now } = await withDatabaseErrorHandling(() =>
    prisma.$transaction(async (tx) => {
      // Same owner lock as create/renew, so a concurrent renew cannot overwrite this
      await lockLostDogOwner(tx, me.id)
      const now = new Date()
      const fresh = await findLockedLostDogPost(tx, post.id)
      if (fresh.status === 'FOUND') return { updated: fresh, now }
      const updated = await tx.lostDogPost.update({
        where: { id: post.id },
        data: { status: 'FOUND', foundAt: now },
      })
      return { updated, now }
    })
  )

  return toOwnerLostDogPost(updated, now)
})
