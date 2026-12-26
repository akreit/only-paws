import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import WalkingStretchModal from '~/components/location/WalkingStretchModal.vue'
import { LocationType } from '~/types'

const createLocation = vi.fn()
const reverseGeocode = vi.fn()

const ModalStub = {
  props: ['modelValue', 'title'],
  template: '<div v-if="modelValue"><h2>{{ title }}</h2><slot /><slot name="footer" /></div>',
}

describe('WalkingStretchModal', () => {
  beforeEach(() => {
    createLocation.mockReset()
    reverseGeocode.mockReset()
    vi.stubGlobal('useLocations', () => ({ createLocation }))
    vi.stubGlobal('useMap', () => ({ reverseGeocode }))
  })

  it('auto-fills approximate street label via reverseGeocode and submits WALKING_STRETCH without googlePlaceId', async () => {
    reverseGeocode.mockResolvedValue('Elm Street, River District')
    const created = { id: 'walk-1', name: 'Quiet shaded loop', type: LocationType.WALKING_STRETCH }
    createLocation.mockResolvedValue(created)

    const wrapper = mount(WalkingStretchModal, {
      props: {
        modelValue: true,
        position: { lat: 48.8566, lng: 2.3522 },
      },
      global: {
        stubs: { Modal: ModalStub },
      },
    })

    await flushPromises()

    const inputs = wrapper.findAll('input')
    expect((inputs[1]?.element as HTMLInputElement).value).toBe('Elm Street, River District')

    await inputs[0]?.setValue('Quiet shaded loop')
    await wrapper.find('[data-testid="sidewalk-yes"]').trigger('click')
    await wrapper.find('[data-testid="shaded-no"]').trigger('click')
    await wrapper.find('[data-testid="best-time-EARLY_MORNING"]').trigger('click')
    await wrapper.find('textarea').setValue('Calm lane with morning shade')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(createLocation).toHaveBeenCalledWith({
      name: 'Quiet shaded loop',
      type: LocationType.WALKING_STRETCH,
      address: 'Elm Street, River District',
      latitude: 48.8566,
      longitude: 2.3522,
      description: 'Calm lane with morning shade',
      sidewalkLowTraffic: true,
      shadedWellLit: false,
      bestTimeOfDay: 'EARLY_MORNING',
    })
    expect(wrapper.emitted('submitted')).toEqual([[created]])
  })

  it('falls back to a coordinate label when reverse geocoding is unavailable', async () => {
    reverseGeocode.mockRejectedValue(new Error('Geocoder unavailable'))

    const wrapper = mount(WalkingStretchModal, {
      props: {
        modelValue: true,
        position: { lat: 51.5074, lng: -0.1278 },
      },
      global: {
        stubs: { Modal: ModalStub },
      },
    })

    await flushPromises()

    const inputs = wrapper.findAll('input')
    expect((inputs[1]?.element as HTMLInputElement).value).toBe('Pinned area (51.5074, -0.1278)')
  })
})
