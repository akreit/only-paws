import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import LostDogFormModal from '~/components/lost/LostDogFormModal.vue'
import { toOwnerLostDogPost, validateLostDogArea } from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

const createPost = vi.fn()
const updatePost = vi.fn()
const uploadLostDogPhoto = vi.fn()
const reverseGeocodeArea = vi.fn()
const PHOTO = 'https://res.cloudinary.com/demo/image/upload/v1/new.jpg'

function mountModal(props: Record<string, unknown> = {}) {
  return mount(LostDogFormModal, {
    props: { modelValue: true, initialCenter: { lat: 10, lng: 20 }, ...props },
    global: { stubs: { teleport: true } },
  })
}

async function uploadPhoto(wrapper: ReturnType<typeof mountModal>) {
  const input = wrapper.find('[data-testid="lost-dog-photo-input"]')
  const file = new File(['x'], 'dog.png', { type: 'image/png' })
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

describe('LostDogFormModal', () => {
  beforeEach(() => {
    createPost.mockReset().mockImplementation(async (input) => ({ id: 'new-1', ...input }))
    updatePost.mockReset().mockImplementation(async (id, input) => ({ id, ...input }))
    uploadLostDogPhoto.mockReset().mockResolvedValue(PHOTO)
    reverseGeocodeArea.mockReset().mockResolvedValue('Old Town, Springfield')
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useLostDogs', () => ({
      saving: ref(false),
      createPost,
      updatePost,
      uploadLostDogPhoto,
      reverseGeocodeArea,
    }))
    vi.stubGlobal('useMap', () => ({
      loadGoogleMaps: vi.fn().mockRejectedValue(new Error('no maps in tests')),
      createMarker: vi.fn(),
    }))
    vi.stubGlobal('useMapStore', () => ({ center: null }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('explains where to drop the pin (not the home address)', async () => {
    const wrapper = mountModal()
    await flushPromises()

    expect(wrapper.find('[data-testid="lost-dog-pin-help"]').text()).toContain(
      'not at your home address'
    )
    expect(wrapper.text()).toContain('Show my number on the public page')
    expect(wrapper.text()).toContain('Also offer WhatsApp')
  })

  it('defaults to the fallback pin with a derived area, both toggles on', async () => {
    const wrapper = mountModal()
    await flushPromises()

    expect(reverseGeocodeArea).toHaveBeenCalledWith(10, 20)
    expect(wrapper.find('[data-testid="lost-dog-area"]').text()).toContain('Old Town, Springfield')
    expect(
      (wrapper.find('[data-testid="lost-dog-show-phone"]').element as HTMLInputElement).checked
    ).toBe(true)
    expect(
      (wrapper.find('[data-testid="lost-dog-whatsapp"]').element as HTMLInputElement).checked
    ).toBe(true)
  })

  it('shows validation errors and does not submit an incomplete form', async () => {
    const wrapper = mountModal()
    await flushPromises()

    await wrapper.find('form').trigger('submit')

    expect(createPost).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain("Dog's name is required")
    expect(wrapper.text()).toContain('Add at least one photo')
    expect(wrapper.text()).toContain('Contact phone is required')
  })

  it('requires a country code', async () => {
    const wrapper = mountModal()
    await flushPromises()
    await wrapper.find('#lost-dog-phone').setValue('555 123 4567')
    await wrapper.find('form').trigger('submit')

    expect(wrapper.text()).toContain('Include your country code')
  })

  it('creates a post with normalized fields and emits saved', async () => {
    const wrapper = mountModal()
    await flushPromises()

    await wrapper.find('#lost-dog-name').setValue(' Biscuit ')
    await uploadPhoto(wrapper)
    await wrapper.find('#lost-dog-description').setValue('Scared, do not chase')
    await wrapper.find('#lost-dog-phone').setValue('+44 20 7946 0958')
    await wrapper.find('[data-testid="lost-dog-whatsapp"]').setValue(false)
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        dogName: 'Biscuit',
        photoUrls: [PHOTO],
        latitude: 10,
        longitude: 20,
        areaLabel: 'Old Town, Springfield',
        description: 'Scared, do not chase',
        contactPhone: '+442079460958',
        showPhone: true,
        offerWhatsApp: false,
      })
    )
    expect(wrapper.emitted('saved')?.[0][0]).toMatchObject({ id: 'new-1' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })

  it('falls back to a valid area label when the derived one looks like an address', async () => {
    reverseGeocodeArea.mockResolvedValue('12 Main Street, Old Town, Springfield')
    const wrapper = mountModal()
    await flushPromises()

    const area = wrapper.find('[data-testid="lost-dog-area"]').text()
    expect(area).toContain('Near the pinned area (10.000, 20.000)')
    expect(area).not.toContain('12 Main Street')

    await wrapper.find('#lost-dog-name').setValue('Biscuit')
    await uploadPhoto(wrapper)
    await wrapper.find('#lost-dog-phone').setValue('+44 20 7946 0958')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const submitted = createPost.mock.calls[0]?.[0].areaLabel
    expect(submitted).toBe('the pinned area (10.000, 20.000)')
    expect(validateLostDogArea(submitted, 10, 20)).toEqual({ ok: true, value: submitted })
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('falls back to the coordinates label when no part of the derived label is valid', async () => {
    reverseGeocodeArea.mockResolvedValue('12 Main Street, 10997')
    const wrapper = mountModal()
    await flushPromises()

    await wrapper.find('#lost-dog-name').setValue('Biscuit')
    await uploadPhoto(wrapper)
    await wrapper.find('#lost-dog-phone').setValue('+44 20 7946 0958')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    const label = 'the pinned area (10.000, 20.000)'
    expect(wrapper.find('[data-testid="lost-dog-area"]').text()).toContain(`Near ${label}`)
    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ areaLabel: label }))
    expect(validateLostDogArea(label, 10, 20).ok).toBe(true)
  })

  it('edits an existing post from the owner copy', async () => {
    const post = toOwnerLostDogPost(createMockLostDogPost())
    const wrapper = mountModal({ post })
    await flushPromises()

    expect((wrapper.find('#lost-dog-phone').element as HTMLInputElement).value).toBe('+15551234567')
    // Editing never moves the pin to the device location
    expect(reverseGeocodeArea).not.toHaveBeenCalled()

    await wrapper.find('[data-testid="lost-dog-show-phone"]').setValue(false)
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(updatePost).toHaveBeenCalledWith(
      'lost-1',
      expect.objectContaining({
        dogName: 'Biscuit',
        latitude: 52.52,
        longitude: 13.405,
        areaLabel: 'Kreuzberg, Berlin',
        showPhone: false,
      })
    )
  })

  it('shows the server error when saving fails', async () => {
    const post = toOwnerLostDogPost(createMockLostDogPost())
    updatePost.mockRejectedValue({ data: { message: 'At most 2 active alerts' } })
    const wrapper = mountModal({ post })
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('At most 2 active alerts')
  })
})
