import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LocationInfo from '~/components/location/LocationInfo.vue'
import type { Location } from '~/types'
import { createMockLocation } from '../../fixtures/factories'

describe('LocationInfo', () => {
  it('renders Walking stretch badge and walking chips on detail view', () => {
    const wrapper = mount(LocationInfo, {
      props: {
        location: createMockLocation({
          name: 'Quiet shaded loop',
          type: 'WALKING_STRETCH' as Location['type'],
          sidewalkLowTraffic: true,
          shadedWellLit: true,
          bestTimeOfDay: 'EVENING' as Location['bestTimeOfDay'],
        }),
      },
    })

    expect(wrapper.text()).toContain('Walking stretch')
    const chips = wrapper.find('ul[aria-label="Walking stretch attributes"]')
    expect(chips.exists()).toBe(true)
    expect(chips.text()).toContain('Sidewalk / low traffic: Yes')
    expect(chips.text()).toContain('Shaded / well-lit: Yes')
    expect(chips.text()).toContain('Best time: Evening')
  })

  it('omits walking chips for non-WALKING_STRETCH locations', () => {
    const wrapper = mount(LocationInfo, {
      props: {
        location: createMockLocation({
          type: 'CAFE' as Location['type'],
          sidewalkLowTraffic: true,
        }),
      },
    })

    expect(wrapper.find('ul[aria-label="Walking stretch attributes"]').exists()).toBe(false)
  })
})
