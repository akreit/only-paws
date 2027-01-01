import type { H3Event } from 'h3'

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/
const FORMATS = ['jpg', 'png', 'webp']

/**
 * Validates a Cloudinary upload the client claims (public id + format) and builds its
 * delivery URL server-side. Uploads are folder-scoped per user, so a user can only claim
 * their own assets; the URL is never taken from the client (it could carry transformations).
 */
export function ownedCloudinaryPhoto(
  event: H3Event,
  {
    publicId,
    format: rawFormat,
    userId,
    label,
  }: { publicId: unknown; format: unknown; userId: string; label: string }
): { url: string; publicId: string } {
  const cloudName = useRuntimeConfig(event).public.cloudinaryCloudName
  if (!cloudName) {
    throw createError({ statusCode: 500, message: 'Image hosting is not configured' })
  }

  const format =
    typeof rawFormat === 'string' ? rawFormat.toLowerCase().replace(/^jpeg$/, 'jpg') : ''
  if (!FORMATS.includes(format)) {
    throw createError({ statusCode: 400, message: `Invalid ${label}: unsupported format` })
  }

  if (
    typeof publicId !== 'string' ||
    publicId.length > 255 ||
    !PUBLIC_ID_PATTERN.test(publicId) ||
    publicId.split('/').includes('..')
  ) {
    throw createError({ statusCode: 400, message: `Invalid ${label}: bad public id` })
  }

  if (!publicId.startsWith(`only-paws/users/${userId}/`)) {
    throw createError({ statusCode: 400, message: `Invalid ${label}: wrong folder` })
  }

  return {
    url: `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}.${format}`,
    publicId,
  }
}
