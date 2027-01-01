import { toOwnerLostDogPost } from '#shared/utils/lost-dogs'

export default defineEventHandler(async (event) => {
  const { post } = await requireOwnedLostDogPost(event)
  const now = new Date()
  const data = parseLostDogInput(await readBody(event), { partial: true, now })

  if (Object.keys(data).length === 0) {
    throw createError({ statusCode: 400, message: 'No changes provided' })
  }

  const updated = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.update({ where: { id: post.id }, data })
  )

  return toOwnerLostDogPost(updated, now)
})
