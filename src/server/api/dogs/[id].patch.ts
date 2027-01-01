export default defineEventHandler(async (event) => {
  const { me, dog } = await requireOwnedDog(event)
  const data = parseDogInput(event, await readBody(event), { userId: me.id, partial: true })

  if (Object.keys(data).length === 0) {
    throw createError({ statusCode: 400, message: 'No changes provided' })
  }

  // The previous Cloudinary asset is not deleted (no admin integration; see profile-photo.put.ts)
  return withDatabaseErrorHandling(() =>
    prisma.dog.update({ where: { id: dog.id }, data, select: PUBLIC_DOG_SELECT })
  )
})
