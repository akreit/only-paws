export default defineEventHandler(async (event) => {
  const me = await requireDbUser(event)
  const data = parseDogInput(event, await readBody(event), { userId: me.id })

  const dog = await withDatabaseErrorHandling(() =>
    prisma.$transaction(async (tx) => {
      await assertDogCapacity(tx, me.id)
      return tx.dog.create({
        data: { ...(data as Required<typeof data>), ownerId: me.id },
        select: PUBLIC_DOG_SELECT,
      })
    })
  )

  setResponseStatus(event, 201)
  return dog
})
