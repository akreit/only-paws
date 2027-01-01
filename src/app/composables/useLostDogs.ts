import type { LostDogBounds, LostDogPostInput, OwnerLostDogPost, PublicLostDogPost } from '~/types'
import { importLibrary } from '@googlemaps/js-api-loader'
import { areaLabelFromGeocoderResults } from '#shared/utils/lost-dogs'

interface FetchError {
  data?: { message?: string }
}

function errorMessage(error: unknown, fallback: string): string {
  return ((error ?? {}) as FetchError).data?.message || fallback
}

/** API access for lost-dog alerts; notifications are dispatched here, callers get the result. */
export function useLostDogs() {
  const notifications = useNotificationsStore()
  const { uploadToCloudinary } = usePhotos()
  const { loadGoogleMaps } = useMap()
  const saving = ref(false)

  function fetchActive(bounds?: LostDogBounds | null) {
    return $fetch<PublicLostDogPost[]>('/api/lost-dogs', { query: bounds ?? {} })
  }

  function fetchMine() {
    return $fetch<OwnerLostDogPost[]>('/api/lost-dogs/mine')
  }

  async function run<T>(request: () => Promise<T>, success: string, failure: string): Promise<T> {
    saving.value = true
    try {
      const result = await request()
      notifications.success(success)
      return result
    } catch (error) {
      notifications.error(errorMessage(error, failure))
      throw error
    } finally {
      saving.value = false
    }
  }

  function createPost(input: LostDogPostInput) {
    return run(
      () => $fetch<OwnerLostDogPost>('/api/lost-dogs', { method: 'POST', body: input }),
      'Lost dog alert is live. Share the link!',
      'Could not create the alert'
    )
  }

  function updatePost(id: string, input: Partial<LostDogPostInput>) {
    return run(
      () => $fetch<OwnerLostDogPost>(`/api/lost-dogs/${id}`, { method: 'PATCH', body: input }),
      'Alert updated',
      'Could not update the alert'
    )
  }

  function markFound(id: string) {
    return run(
      () => $fetch<OwnerLostDogPost>(`/api/lost-dogs/${id}/found`, { method: 'POST' }),
      'So glad they are back home!',
      'Could not mark as found'
    )
  }

  function renew(id: string) {
    return run(
      () => $fetch<OwnerLostDogPost>(`/api/lost-dogs/${id}/renew`, { method: 'POST' }),
      'Alert renewed for 30 days',
      'Could not renew the alert'
    )
  }

  async function uploadLostDogPhoto(file: File): Promise<string> {
    try {
      return (await uploadToCloudinary(file)).url
    } catch (error) {
      notifications.error('Photo upload failed')
      throw error
    }
  }

  /** Neighborhood / area for a pin (never the street address); null when unavailable. */
  async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
    try {
      await loadGoogleMaps()
      const { Geocoder } = await importLibrary('geocoding')
      const { results } = await new Geocoder().geocode({ location: { lat, lng } })
      return areaLabelFromGeocoderResults(results)
    } catch {
      return null
    }
  }

  return {
    saving,
    fetchActive,
    fetchMine,
    createPost,
    updatePost,
    markFound,
    renew,
    uploadLostDogPhoto,
    reverseGeocodeArea,
  }
}
