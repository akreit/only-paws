import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { boundsToQuery, useLostDogMapLayer } from '~/composables/useLostDogMapLayer'
import { toPublicLostDogPost } from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

const fetchActive = vi.fn()
const createMarker = vi.fn()

function fakeBounds() {
  return {
    getNorthEast: () => ({ lat: () => 53, lng: () => 14 }),
    getSouthWest: () => ({ lat: () => 52, lng: () => 13 }),
  } as unknown as google.maps.LatLngBounds
}

function fakeMap() {
  const listeners: Record<string, () => void> = {}
  return {
    listeners,
    getBounds: () => fakeBounds(),
    addListener: vi.fn((name: string, fn: () => void) => {
      listeners[name] = fn
      return { remove: vi.fn() }
    }),
  }
}

function mountLayer(map: ReturnType<typeof shallowRef<google.maps.Map | null>>) {
  let layer!: ReturnType<typeof useLostDogMapLayer>
  const wrapper = mount(
    defineComponent({
      setup() {
        layer = useLostDogMapLayer(map)
        return () => h('div')
      },
    })
  )
  return { wrapper, layer: () => layer }
}

describe('useLostDogMapLayer', () => {
  const post = toPublicLostDogPost(createMockLostDogPost())

  beforeEach(() => {
    fetchActive.mockReset().mockResolvedValue([post])
    createMarker.mockReset().mockImplementation(() => ({ setMap: vi.fn(), setZIndex: vi.fn() }))
    vi.stubGlobal('useLostDogs', () => ({ fetchActive }))
    vi.stubGlobal('useMap', () => ({ createMarker }))
    window.google.maps.Size = vi.fn() as unknown as typeof google.maps.Size
    window.google.maps.Point = vi.fn() as unknown as typeof google.maps.Point
  })

  it('converts map bounds to query params', () => {
    expect(boundsToQuery(fakeBounds())).toEqual({ north: 53, south: 52, east: 14, west: 13 })
    expect(boundsToQuery(null)).toBeNull()
  })

  it('loads posts in the visible area and draws lost-dog markers', async () => {
    const map = fakeMap()
    const { layer } = mountLayer(shallowRef(map as unknown as google.maps.Map))
    await flushPromises()

    expect(fetchActive).toHaveBeenCalledWith({ north: 53, south: 52, east: 14, west: 13 })
    expect(createMarker).toHaveBeenCalledWith(
      expect.objectContaining({
        position: { lat: 52.52, lng: 13.405 },
        title: 'Lost dog: Biscuit',
      })
    )

    createMarker.mock.calls[0][0].onClick()
    expect(layer().selected.value).toEqual(post)

    map.listeners.click()
    expect(layer().selected.value).toBeNull()
  })

  it('refetches (debounced) when the map goes idle and closes vanished posts', async () => {
    vi.useFakeTimers()
    try {
      const map = fakeMap()
      const { layer } = mountLayer(shallowRef(map as unknown as google.maps.Map))
      await flushPromises()
      layer().selected.value = post

      fetchActive.mockResolvedValue([])
      map.listeners.idle()
      map.listeners.idle()
      await vi.advanceTimersByTimeAsync(500)

      expect(fetchActive).toHaveBeenCalledTimes(2)
      expect(layer().selected.value).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits for the map and keeps the map usable when loading fails', async () => {
    const map = shallowRef<google.maps.Map | null>(null)
    mountLayer(map)
    await flushPromises()
    expect(fetchActive).not.toHaveBeenCalled()

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchActive.mockRejectedValue(new Error('down'))
    map.value = fakeMap() as unknown as google.maps.Map
    await flushPromises()

    expect(consoleError).toHaveBeenCalled()
  })

  it('removes markers on unmount', async () => {
    const setMap = vi.fn()
    createMarker.mockImplementation(() => ({ setMap, setZIndex: vi.fn() }))
    const { wrapper } = mountLayer(shallowRef(fakeMap() as unknown as google.maps.Map))
    await flushPromises()

    wrapper.unmount()
    expect(setMap).toHaveBeenCalledWith(null)
  })
})
