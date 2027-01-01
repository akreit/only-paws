import { lostDogExpiresAt, toOwnerLostDogPost } from '#shared/utils/lost-dogs'

export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const now = new Date()
  const data = parseLostDogInput(await readBody(event), { now })

  const created = await withDatabaseErrorHandling(() =>
    prisma.$transaction(async (tx) => {
      await lockLostDogOwner(tx, me.id)
      await assertLostDogCapacity(tx, me.id, now)
      return tx.lostDogPost.create({
        data: {
          ...(data as Required<typeof data>),
          ownerId: me.id,
          status: 'LOST',
          expiresAt: lostDogExpiresAt(now),
        },
      })
    })
  )

  return toOwnerLostDogPost(created, now)
})
