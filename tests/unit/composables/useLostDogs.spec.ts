import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useNotificationsStore } from '~/stores/notifications'
import { useLostDogs } from '~/composables/useLostDogs'

const importLibrary = vi.hoisted(() => vi.fn())
vi.mock('@googlemaps/js-api-loader', () => ({ importLibrary, setOptions: vi.fn() }))

const fetchMock = vi.fn()
const uploadToCloudinary = vi.fn()
const loadGoogleMaps = vi.fn()

describe('useLostDogs', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchMock.mockReset().mockResolvedValue({ id: 'p1' })
    uploadToCloudinary.mockReset()
    loadGoogleMaps.mockReset().mockResolvedValue(undefined)
    importLibrary.mockReset()
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('useNotificationsStore', useNotificationsStore)
    vi.stubGlobal('usePhotos', () => ({ uploadToCloudinary }))
    vi.stubGlobal('useMap', () => ({ loadGoogleMaps }))
  })

  it('fetches active posts with optional bounds and the owner list', async () => {
    const { fetchActive, fetchMine } = useLostDogs()
    const bounds = { north: 1, south: 0, east: 1, west: 0 }

    await fetchActive(bounds)
    await fetchActive()
    await fetchMine()

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/lost-dogs', { query: bounds })
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/lost-dogs', { query: {} })
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/lost-dogs/mine')
  })

  it('calls the mutation endpoints and notifies on success', async () => {
    const notifications = useNotificationsStore()
    const success = vi.spyOn(notifications, 'success')
    const { createPost, updatePost, markFound, renew } = useLostDogs()
    const input = { dogName: 'Biscuit' } as never

    await createPost(input)
    await updatePost('p1', { description: 'x' })
    await markFound('p1')
    await renew('p1')

    expect(fetchMock).toHaveBeenCalledWith('/api/lost-dogs', { method: 'POST', body: input })
    expect(fetchMock).toHaveBeenCalledWith('/api/lost-dogs/p1', {
      method: 'PATCH',
      body: { description: 'x' },
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/lost-dogs/p1/found', { method: 'POST' })
    expect(fetchMock).toHaveBeenCalledWith('/api/lost-dogs/p1/renew', { method: 'POST' })
    expect(success).toHaveBeenCalledTimes(4)
  })

  it('surfaces the server message on failure and rethrows', async () => {
    const notifications = useNotificationsStore()
    const error = vi.spyOn(notifications, 'error')
    fetchMock.mockRejectedValue({ data: { message: 'At most 2 active alerts' } })
    const { renew, saving } = useLostDogs()

    await expect(renew('p1')).rejects.toBeTruthy()
    expect(error).toHaveBeenCalledWith('At most 2 active alerts')
    expect(saving.value).toBe(false)
  })

  it('uploads photos to Cloudinary and returns the URL', async () => {
    uploadToCloudinary.mockResolvedValueOnce({ url: 'https://res.cloudinary.com/x.jpg' })
    const { uploadLostDogPhoto } = useLostDogs()
    const file = new File(['x'], 'dog.png', { type: 'image/png' })

    await expect(uploadLostDogPhoto(file)).resolves.toBe('https://res.cloudinary.com/x.jpg')

    uploadToCloudinary.mockRejectedValueOnce(new Error('Upload failed'))
    await expect(uploadLostDogPhoto(file)).rejects.toThrow('Upload failed')
  })

  it('reverse geocodes to an area label, or null on failure', async () => {
    const geocode = vi.fn().mockResolvedValue({
      results: [{ address_components: [{ long_name: 'Bandra', types: ['sublocality'] }] }],
    })
    importLibrary.mockResolvedValue({
      Geocoder: vi.fn(function () {
        return { geocode }
      }),
    })
    const { reverseGeocodeArea } = useLostDogs()

    await expect(reverseGeocodeArea(19, 72.8)).resolves.toBe('Bandra')
    expect(geocode).toHaveBeenCalledWith({ location: { lat: 19, lng: 72.8 } })

    loadGoogleMaps.mockRejectedValue(new Error('offline'))
    await expect(reverseGeocodeArea(19, 72.8)).resolves.toBeNull()
  })
})
