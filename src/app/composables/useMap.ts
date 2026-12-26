import { setOptions, importLibrary } from '@googlemaps/js-api-loader'

// Shared so concurrent callers (page setup, map init, geocoding) trigger a single load
let loadPromise: Promise<typeof google.maps> | null = null

export function useMap() {
  const config = useRuntimeConfig()
  const mapStore = useMapStore()

  function loadGoogleMaps(): Promise<typeof google.maps> {
    if (!loadPromise) setOptions({ key: config.public.googleMapsApiKey as string })

    return (loadPromise ??= importLibrary('maps').then(
      () => window.google.maps,
      (err) => {
        console.error('[Maps] Failed to import libraries:', err)
        loadPromise = null
        throw err
      }
    ))
  }

  /** Warm the Places library (e.g. on search focus); never throws. */
  function prefetchPlaces(): void {
    void loadGoogleMaps()
      .then(() => importLibrary('places'))
      .catch(() => {})
  }

  /** Warm the Maps script only; never reads or saves the user's position. Never throws. */
  function preloadMap(): void {
    void loadGoogleMaps().catch(() => {})
  }

  /** The center is the store's, else the caller-resolved `initialCenter`, else Bangalore. */
  async function initializeMap(
    element: HTMLElement,
    { initialCenter }: { initialCenter?: { lat: number; lng: number } | null } = {}
  ): Promise<google.maps.Map> {
    await loadGoogleMaps()

    const center = mapStore.center ?? initialCenter ?? { lat: 12.9716, lng: 77.5946 }
    const zoom = mapStore.zoom

    const map = new google.maps.Map(element, {
      center,
      zoom,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
    })

    // Surface API key auth errors (referrer restrictions, billing, etc.)
    ;(window as Window & { gm_authFailure?: () => void }).gm_authFailure = () => {
      console.error(
        '[Maps] Authentication failed — check API key referrer restrictions and billing'
      )
    }

    mapStore.setMapInstance(map)

    map.addListener('center_changed', () => {
      const center = map.getCenter()
      if (center) {
        mapStore.setCenter({ lat: center.lat(), lng: center.lng() })
      }
    })

    map.addListener('zoom_changed', () => {
      mapStore.setZoom(map.getZoom() || mapStore.zoom)
    })

    map.addListener('bounds_changed', () => {
      const bounds = map.getBounds()
      if (bounds) {
        mapStore.setBounds(bounds)
      }
    })

    return map
  }

  function createMarker(options: {
    map: google.maps.Map
    position: { lat: number; lng: number }
    title?: string
    icon?: google.maps.Icon | google.maps.Symbol
    draggable?: boolean
    onClick?: () => void
    onDragEnd?: (position: { lat: number; lng: number }) => void
  }): google.maps.Marker {
    const marker = new google.maps.Marker({
      map: options.map,
      position: options.position,
      title: options.title,
      icon: options.icon,
      draggable: options.draggable,
    })

    if (options.onClick) {
      marker.addListener('click', options.onClick)
    }

    if (options.onDragEnd) {
      const handleDragEnd = options.onDragEnd
      marker.addListener('dragend', () => {
        const pos = marker.getPosition()
        if (pos) {
          handleDragEnd({ lat: pos.lat(), lng: pos.lng() })
        }
      })
    }

    return marker
  }

  async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    await loadGoogleMaps()
    const { Geocoder } = await importLibrary('geocoding')
    const geocoder = new Geocoder()

    return new Promise((resolve) => {
      geocoder.geocode({ address }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          const location = results[0].geometry.location
          resolve({ lat: location.lat(), lng: location.lng() })
        } else {
          resolve(null)
        }
      })
    })
  }

  async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
    await loadGoogleMaps()
    const { Geocoder } = await importLibrary('geocoding')
    const geocoder = new Geocoder()

    return new Promise((resolve) => {
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          resolve(results[0].formatted_address)
        } else {
          resolve(null)
        }
      })
    })
  }

  return {
    loadGoogleMaps,
    prefetchPlaces,
    initializeMap,
    preloadMap,
    createMarker,
    geocodeAddress,
    reverseGeocode,
    mapStore,
  }
}
