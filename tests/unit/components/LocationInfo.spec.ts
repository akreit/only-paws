import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LocationInfo from '~/components/location/LocationInfo.vue'
import { BoardingServiceType, BoardingSetupType, LocationType, type Location } from '~/types'
import { createMockLocation } from '../../fixtures/factories'

describe('LocationInfo', () => {
  it('renders Facility badge, boarding fact pills, and sanitized Instagram link', () => {
    const wrapper = mount(LocationInfo, {
      props: {
        location: createMockLocation({
          type: LocationType.DAYCARE_BOARDING,
          boardingSetupType: BoardingSetupType.FACILITY,
          boardingServiceType: BoardingServiceType.BOTH,
          boardingCageFree: true,
          boardingOvernightStaff: true,
          instagramHandle: 'happypaws',
          website: 'https://happypaws.example.com',
          phone: '+1 555-123-4567',
        }),
      },
    })

    expect(wrapper.find('[data-testid="boarding-setup-badge"]').text()).toBe('Facility')
    expect(wrapper.find('[data-testid="boarding-fact-pills"]').text()).toContain(
      'Daycare & Overnight'
    )
    expect(wrapper.find('[data-testid="boarding-fact-pills"]').text()).toContain('Cage-free')
    expect(wrapper.find('[data-testid="boarding-fact-pills"]').text()).toContain(
      'Overnight staff on site'
    )
    expect(wrapper.find('[data-testid="location-instagram-link"]').attributes('href')).toBe(
      'https://instagram.com/happypaws'
    )
  })

  it('renders Home boarding · Approximate area badge and Approximate area address prefix', () => {
    const wrapper = mount(LocationInfo, {
      props: {
        location: createMockLocation({
          type: LocationType.DAYCARE_BOARDING,
          address: 'Northside',
          boardingSetupType: BoardingSetupType.HOME_BOARDING,
          boardingServiceType: BoardingServiceType.OVERNIGHT_BOARDING,
          website: 'javascript:alert(1)',
        }),
      },
    })

    expect(wrapper.find('[data-testid="boarding-setup-badge"]').text()).toBe(
      'Home boarding · Approximate area'
    )
    expect(wrapper.text()).toContain('Approximate area: Northside')
    expect(wrapper.find('a[href^="javascript:"]').exists()).toBe(false)
  })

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
