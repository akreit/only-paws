import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '~/stores/user'
import { useNotificationsStore } from '~/stores/notifications'
import { useDogs } from '~/composables/useDogs'
import { createMockDog, createMockUser } from '../../fixtures/factories'

const fetchMock = vi.fn()
const uploadToCloudinary = vi.fn()
const bruno = createMockDog({ id: 'd1', name: 'Bruno' })
const coco = createMockDog({ id: 'd2', name: 'Coco' })

describe('useDogs', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchMock.mockReset()
    uploadToCloudinary.mockReset()
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useUserStore', useUserStore)
    vi.stubGlobal('useNotificationsStore', useNotificationsStore)
    vi.stubGlobal('useProfile', () => ({ uploadToCloudinary }))
    useUserStore().setUser(createMockUser({ id: 'u1', dogs: [bruno], hasDog: true }) as never)
  })

  it("reads the signed-in user's dogs from the store", () => {
    expect(useDogs().dogs.value).toEqual([bruno])
  })

  it('creates a dog, appends it to the store and notifies', async () => {
    fetchMock.mockResolvedValue(coco)
    const success = vi.spyOn(useNotificationsStore(), 'success')
    const { createDog, dogs } = useDogs()
    const input = { name: 'Coco' } as never

    await expect(createDog(input)).resolves.toEqual(coco)

    expect(fetchMock).toHaveBeenCalledWith('/api/dogs', { method: 'POST', body: input })
    expect(dogs.value.map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(success).toHaveBeenCalledWith('Coco added')
  })

  it('updates a dog in place', async () => {
    const updated = { ...bruno, playStyle: 'GENTLE' }
    fetchMock.mockResolvedValue(updated)
    const { updateDog, dogs } = useDogs()

    await updateDog('d1', { playStyle: 'GENTLE' })

    expect(fetchMock).toHaveBeenCalledWith('/api/dogs/d1', {
      method: 'PATCH',
      body: { playStyle: 'GENTLE' },
    })
    expect(dogs.value).toEqual([updated])
  })

  it('removes a dog and derives hasDog from what is left', async () => {
    fetchMock.mockResolvedValue({ ok: true, id: 'd1' })
    const { removeDog, dogs } = useDogs()

    await removeDog('d1')

    expect(fetchMock).toHaveBeenCalledWith('/api/dogs/d1', { method: 'DELETE' })
    expect(dogs.value).toEqual([])
    expect(useUserStore().user?.hasDog).toBe(false)
  })

  it('shows the server message on failure and rethrows', async () => {
    fetchMock.mockRejectedValue({ data: { message: 'You can add at most 5 dogs' } })
    const { createDog, saving } = useDogs()

    await expect(createDog({ name: 'Six' } as never)).rejects.toBeTruthy()
    expect(useNotificationsStore().notifications[0]).toMatchObject({
      type: 'error',
      message: 'You can add at most 5 dogs',
    })
    expect(saving.value).toBe(false)
  })

  it("uploads photos into the owner's dogs folder", async () => {
    uploadToCloudinary.mockResolvedValue({ publicId: 'only-paws/users/u1/dogs/x', format: 'jpg' })
    const file = new File(['x'], 'dog.jpg', { type: 'image/jpeg' })

    await useDogs().uploadDogPhoto(file)

    expect(uploadToCloudinary).toHaveBeenCalledWith(file, 'only-paws/users/u1/dogs')
  })

  it('rejects unsupported photo files before uploading', async () => {
    const file = new File(['x'], 'dog.gif', { type: 'image/gif' })
    await expect(useDogs().uploadDogPhoto(file)).rejects.toThrow('JPEG, PNG or WebP')
    expect(uploadToCloudinary).not.toHaveBeenCalled()
  })

  it('notifies when the upload fails', async () => {
    uploadToCloudinary.mockRejectedValue(new Error('Upload failed'))
    const file = new File(['x'], 'dog.jpg', { type: 'image/jpeg' })

    await expect(useDogs().uploadDogPhoto(file)).rejects.toThrow('Upload failed')
    expect(useNotificationsStore().notifications[0]).toMatchObject({
      type: 'error',
      message: 'Photo upload failed',
    })
  })
})
