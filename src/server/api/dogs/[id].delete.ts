export default defineEventHandler(async (event) => {
  const { dog } = await requireOwnedDog(event)

  await withDatabaseErrorHandling(() => prisma.dog.delete({ where: { id: dog.id } }))

  return { ok: true, id: dog.id }
})
