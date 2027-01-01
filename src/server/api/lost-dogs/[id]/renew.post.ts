import { lostDogExpiresAt, lostDogState, toOwnerLostDogPost } from '#shared/utils/lost-dogs'

/** Puts the alert back on the map for another 30 days (repeatable; found posts reopen too). */
export default defineEventHandler(async (event) => {
  const { me, post } = await requireOwnedLostDogPost(event)

  const { updated, now } = await withDatabaseErrorHandling(() =>
    prisma.$transaction(async (tx) => {
      // Decide on fresh state under the owner lock: the post may have been marked found,
      // expired or deleted, and other posts created, since the read above
      await lockLostDogOwner(tx, me.id)
      const now = new Date()
      const fresh = await findLockedLostDogPost(tx, post.id)
      // An active post extending itself does not add to the owner's active count
      if (lostDogState(fresh, now) !== 'ACTIVE') await assertLostDogCapacity(tx, me.id, now)
      const updated = await tx.lostDogPost.update({
        where: { id: post.id },
        data: { status: 'LOST', foundAt: null, expiresAt: lostDogExpiresAt(now) },
      })
      return { updated, now }
    })
  )

  return toOwnerLostDogPost(updated, now)
})
