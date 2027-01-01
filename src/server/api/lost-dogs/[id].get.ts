import { toPublicLostDogPost } from '#shared/utils/lost-dogs'

/** Public lost-dog page data; no sign-in needed. The phone is null unless active and shown. */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')?.trim()
  if (!id) throw createError({ statusCode: 400, message: 'Post ID is required' })

  const post = await withDatabaseErrorHandling(() =>
    prisma.lostDogPost.findUnique({ where: { id } })
  )
  if (!post) throw createError({ statusCode: 404, message: 'Lost dog alert not found' })

  const viewer = await getOptionalDbUser(event)

  // Viewer-specific (isOwner) and state can flip at any moment: never cache
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return {
    ...toPublicLostDogPost(post),
    isOwner: viewer?.id === post.ownerId,
  }
})
