import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import type { LostDogBounds, PublicLostDogPost } from '~/types'
import { getLostDogMarkerIcon, toGoogleIcon } from '~/utils/map-markers'

const REFRESH_DEBOUNCE_MS = 400
// Above place markers so an alert is never hidden under a park or cafe pin
const LOST_DOG_MARKER_Z_INDEX = 1000

export function boundsToQuery(bounds: google.maps.LatLngBounds | null | undefined) {
  if (!bounds) return null
  const ne = bounds.getNorthEast()
  const sw = bounds.getSouthWest()
  return { north: ne.lat(), south: sw.lat(), east: ne.lng(), west: sw.lng() } as LostDogBounds
}

/**
 * Lost-dog markers for the current map area: refetches when the map settles, draws distinct
 * markers and tracks the tapped post for the preview card. Independent from place markers.
 */
export function useLostDogMapLayer(map: Ref<google.maps.Map | null>) {
  const { fetchActive } = useLostDogs()
  const { createMarker } = useMap()

  const posts = shallowRef<PublicLostDogPost[]>([])
  const selected = ref<PublicLostDogPost | null>(null)
  const markers: google.maps.Marker[] = []
  let listeners: google.maps.MapsEventListener[] = []
  let timer: ReturnType<typeof setTimeout> | null = null
  let requestId = 0

  function clearMarkers() {
    markers.forEach((marker) => marker.setMap(null))
    markers.length = 0
  }

  function drawMarkers() {
    const target = map.value
    clearMarkers()
    if (!target) return
    const icon = toGoogleIcon(getLostDogMarkerIcon())
    for (const post of posts.value) {
      const marker = createMarker({
        map: target,
        position: { lat: post.latitude, lng: post.longitude },
        title: `Lost dog: ${post.dogName}`,
        icon,
        onClick: () => {
          selected.value = post
        },
      })
      marker.setZIndex?.(LOST_DOG_MARKER_Z_INDEX)
      markers.push(marker)
    }
  }

  async function refresh() {
    const target = map.value
    if (!target) return
    const id = ++requestId
    try {
      const result = await fetchActive(boundsToQuery(target.getBounds()))
      if (id !== requestId) return
      posts.value = result
      // A selected post that left the map (found / expired / out of view) closes its card
      if (selected.value && !result.some((post) => post.id === selected.value?.id)) {
        selected.value = null
      }
      drawMarkers()
    } catch (error) {
      // The layer is optional: the rest of the map keeps working
      console.error('Failed to load lost dog alerts:', error)
    }
  }

  function scheduleRefresh() {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      void refresh()
    }, REFRESH_DEBOUNCE_MS)
  }

  function detach() {
    listeners.forEach((listener) => listener.remove())
    listeners = []
    if (timer) clearTimeout(timer)
    timer = null
    clearMarkers()
  }

  function dismiss() {
    selected.value = null
  }

  watch(
    map,
    (target) => {
      detach()
      if (!target) return
      listeners = [
        target.addListener('idle', scheduleRefresh),
        target.addListener('click', dismiss),
      ]
      void refresh()
    },
    { immediate: true }
  )

  onBeforeUnmount(detach)

  return { posts, selected, refresh, dismiss, detach }
}
