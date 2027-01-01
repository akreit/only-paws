import { validateProfileUpdate } from '../../../app/utils/profile'

export default defineEventHandler(async (event) => {
  const existing = await requireDbUser(event)
  const body = await readBody(event)

  const { valid, data, errors } = validateProfileUpdate(body)
  if (!valid) {
    throw createError({
      statusCode: 400,
      message: `Invalid profile: ${errors.map((e) => e.message).join('; ')}`,
    })
  }

  const dbUser = await prisma.user.update({
    where: { id: existing.id },
    data,
    include: CURRENT_USER_INCLUDE,
  })

  // Same shape as the `user` object returned by GET /api/users/profile
  return toCurrentUser(dbUser)
})
