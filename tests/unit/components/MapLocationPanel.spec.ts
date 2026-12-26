import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import MapLocationPanel from '~/components/location/MapLocationPanel.vue'
import { BoardingServiceType, BoardingSetupType, LocationType, type Location } from '~/types'
import { createMockLocation, createMockPhoto } from '../../fixtures/factories'

let wrapper: VueWrapper | undefined

function factory(overrides: Partial<Location> = {}) {
  wrapper = mount(MapLocationPanel, {
    attachTo: document.body,
    props: { location: createMockLocation(overrides) },
    global: {
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })
  return wrapper
}

afterEach(() => wrapper?.unmount())

describe('MapLocationPanel', () => {
  it('renders the stored summary', () => {
    const w = factory({
      photos: [createMockPhoto({ url: 'https://img.test/a.jpg' })],
      averageRating: 4.5,
      _count: { reviews: 3, photos: 1, favorites: 7 },
      breedRestrictions: 'No pit bulls',
    })

    expect(w.attributes('role')).toBe('dialog')
    expect(w.find('h2').text()).toBe('Test Dog Park')
    expect(w.attributes('aria-labelledby')).toBe(w.find('h2').attributes('id'))
    expect(w.text()).toContain('Park')
    expect(w.text()).toContain('(3 reviews)')
    expect(w.text()).toContain('7')
    expect(w.text()).toContain('123 Test Street')
    expect(w.text()).toContain('A great place for dogs')
    expect(w.text()).toContain('Off-leash area')
    expect(w.text()).toContain('Leash optional')
    expect(w.text()).toContain('No pit bulls')
    expect(w.text()).toContain('Water bowls')
    expect(w.find('a[href="tel:+15551234567"]').exists()).toBe(true)
    expect(w.find('[data-testid="map-panel-call"]').attributes('href')).toBe('tel:+15551234567')
    expect(w.find('a[href="https://example.com"]').exists()).toBe(true)

    const img = w.find('img')
    expect(img.attributes('src')).toBe('https://img.test/a.jpg')
    expect(img.attributes('alt')).toBeTruthy()
    expect(img.attributes('loading')).toBe('lazy')
    expect(img.attributes('decoding')).toBe('async')
  })

  it('omits missing optional fields', () => {
    const w = factory({
      description: undefined,
      website: undefined,
      phone: undefined,
      leashRequired: undefined,
      offLeashArea: undefined,
      amenities: undefined,
    })

    expect(w.find('img').exists()).toBe(false)
    expect(w.find('ul[aria-label="Dog-friendly features"]').exists()).toBe(false)
    expect(w.find('a[href^="tel:"]').exists()).toBe(false)
    expect(w.find('[data-testid="map-panel-call"]').exists()).toBe(false)
    expect(w.text()).toContain('(0 reviews)')
    expect(w.text()).not.toContain('Website')
  })

  it('links Details to the full place page', () => {
    const w = factory({ id: 'abc' })

    const link = w.findAll('a').find((a) => a.text() === 'Details')
    expect(link?.attributes('href')).toBe('/locations/abc')
  })

  it('shows the numeric rating and a formatted phone number', () => {
    const w = factory({ averageRating: 4.5, phone: '5551234567' })

    expect(w.text()).toContain('4.5')
    expect(w.find('a[href="tel:5551234567"]').text()).toBe('(555) 123-4567')
    expect(w.find('[data-testid="map-panel-call"]').attributes('href')).toBe('tel:5551234567')
  })

  it('emits close from the X button and the Escape key inside the panel', async () => {
    const w = factory()

    await w.find('button[aria-label="Close place details"]').trigger('click')
    await w.find('h2').trigger('keydown', { key: 'Escape' })
    await w.find('h2').trigger('keydown', { key: 'a' })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    expect(w.emitted('close')).toHaveLength(2)
  })

  it('restores focus to the opener on close', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()

    const w = factory()
    await w.vm.$nextTick()
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(w.find('h2').element)

    w.unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it('does not steal focus back when focus already left the panel', async () => {
    const opener = document.createElement('button')
    const other = document.createElement('button')
    document.body.append(opener, other)
    opener.focus()

    const w = factory()
    await w.vm.$nextTick()
    await w.vm.$nextTick()
    other.focus()

    w.unmount()
    expect(document.activeElement).toBe(other)
    opener.remove()
    other.remove()
  })

  it('does not restore focus to a detached opener', () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()

    const w = factory()
    opener.remove()
    expect(() => w.unmount()).not.toThrow()
  })

  it('focuses the heading when opened', async () => {
    const w = factory()
    await w.vm.$nextTick()
    await w.vm.$nextTick()

    expect(document.activeElement).toBe(w.find('h2').element)
  })

  it('renders boarding setup badge, fact pills, and public contact CTAs for a Facility', () => {
    const w = factory({
      type: LocationType.DAYCARE_BOARDING,
      boardingSetupType: BoardingSetupType.FACILITY,
      boardingServiceType: BoardingServiceType.BOTH,
      boardingCageFree: true,
      boardingOvernightStaff: true,
      phone: '+1 555-123-4567',
      instagramHandle: 'pawsdaycare',
      website: 'https://pawsdaycare.example.com',
    })

    expect(w.find('[data-testid="boarding-setup-badge"]').text()).toBe('Facility')
    expect(w.find('[data-testid="boarding-fact-pills"]').text()).toContain('Daycare & Overnight')
    expect(w.find('[data-testid="boarding-fact-pills"]').text()).toContain('Cage-free')
    expect(w.find('[data-testid="boarding-fact-pills"]').text()).toContain(
      'Overnight staff on site'
    )
    // One-tap Call from #62; sanitizeTelHref keeps digits and a leading +
    expect(w.find('[data-testid="map-panel-call"]').attributes('href')).toBe('tel:+15551234567')
    expect(w.find('[data-testid="panel-cta-instagram"]').attributes('href')).toBe(
      'https://instagram.com/pawsdaycare'
    )
  })

  it('renders Home boarding · Approximate area badge and Approximate area address prefix', () => {
    const w = factory({
      type: LocationType.DAYCARE_BOARDING,
      address: 'Northside',
      boardingSetupType: BoardingSetupType.HOME_BOARDING,
      boardingServiceType: BoardingServiceType.OVERNIGHT_BOARDING,
      website: 'javascript:alert(1)',
      phone: 'javascript:alert(1)',
    })

    expect(w.find('[data-testid="boarding-setup-badge"]').text()).toBe(
      'Home boarding · Approximate area'
    )
    expect(w.text()).toContain('Approximate area: Northside')
    expect(w.find('[data-testid="map-panel-call"]').exists()).toBe(false)
    expect(w.find('a[href^="tel:"]').exists()).toBe(false)
    expect(w.find('[data-testid="panel-cta-website"]').exists()).toBe(false)
  })

  it('renders Walking stretch badge and walking chips when set', () => {
    const w = factory({
      type: 'WALKING_STRETCH' as Location['type'],
      sidewalkLowTraffic: true,
      shadedWellLit: false,
      bestTimeOfDay: 'EARLY_MORNING' as Location['bestTimeOfDay'],
    })

    expect(w.text()).toContain('Walking stretch')
    const list = w.find('ul[aria-label="Walking stretch attributes"]')
    expect(list.exists()).toBe(true)
    expect(list.text()).toContain('Sidewalk / low traffic: Yes')
    expect(list.text()).toContain('Shaded / well-lit: No')
    expect(list.text()).toContain('Best time: Early morning')
  })

  it('hides walking chips for non-WALKING_STRETCH locations', () => {
    const w = factory({
      type: 'PARK' as Location['type'],
      sidewalkLowTraffic: true,
      bestTimeOfDay: 'DAYTIME' as Location['bestTimeOfDay'],
    })

    expect(w.find('ul[aria-label="Walking stretch attributes"]').exists()).toBe(false)
  })
})
