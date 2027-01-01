export default defineEventHandler(async (event) => {
  const existing = await requireDbUser(event)
  const body = await readBody(event)
  const { publicId, format } = body ?? {}

  const photo = ownedCloudinaryPhoto(event, {
    publicId,
    format,
    userId: existing.id,
    label: 'profile photo',
  })

  // The previous Cloudinary asset is not deleted: like photos/[id].delete.ts, the server has no
  // Cloudinary admin integration, so replaced assets are left in the cloud.
  const dbUser = await prisma.user.update({
    where: { id: existing.id },
    data: { profilePhotoUrl: photo.url, profilePhotoPublicId: photo.publicId },
    include: CURRENT_USER_INCLUDE,
  })

  return toCurrentUser(dbUser)
})
