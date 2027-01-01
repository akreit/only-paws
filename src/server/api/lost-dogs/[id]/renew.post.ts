import { lostDogExpiresAt, lostDogState, toOwnerLostDogPost } from '#shared/utils/lost-dogs'

/** Puts the alert back on the map for another 30 days (repeatable; found posts reopen too). */
export default defineEventHandler(async (event) => {
  const { me, post } = await requireOwnedLostDogPost(event)
  const now = new Date()
  const alreadyActive = lostDogState(post, now) === 'ACTIVE'

  const updated = await withDatabaseErrorHandling(() =>
    prisma.$transaction(async (tx) => {
      // An active post extending itself does not add to the owner's active count
      if (!alreadyActive) await assertLostDogCapacity(tx, me.id, now)
      return tx.lostDogPost.update({
        where: { id: post.id },
        data: { status: 'LOST', foundAt: null, expiresAt: lostDogExpiresAt(now) },
      })
    })
  )

  return toOwnerLostDogPost(updated, now)
})
