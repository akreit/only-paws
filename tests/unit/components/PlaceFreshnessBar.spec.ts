import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PlaceFreshnessBar from '~/components/location/PlaceFreshnessBar.vue'
import { createMockLocation } from '../../fixtures/factories'

const fetchMock = vi.fn()

describe('PlaceFreshnessBar', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('$fetch', fetchMock)
  })

  it('renders freshness strip and dealbreaker chips, and hides check-in buttons when signed out', () => {
    const wrapper = mount(PlaceFreshnessBar, {
      props: {
        isSignedIn: false,
        location: createMockLocation({
          coveredSeating: true,
          largeDogsWelcome: true,
          hasTimeRestrictions: true,
          timeRestrictionsNote: 'Weekdays only',
          freshness: {
            lastConfirmedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
            confirmedCount: 3,
            recentTurnedAwayCount: 1,
            latestTurnedAwayAt: new Date(Date.now() - 86_400_000).toISOString(),
            latestTurnedAwayReason: 'DAY_TIME_RESTRICTION',
            userCheckIn: null,
          },
        }),
      },
    })

    const strip = wrapper.find('[data-testid="freshness-strip"]')
    expect(strip.text()).toContain('Last confirmed 2 days ago')
    expect(strip.text()).toContain('1 turned away 1 day ago')
    expect(strip.text()).toContain('Day/time restriction')

    const chips = wrapper.find('[data-testid="dealbreaker-chips"]')
    expect(chips.text()).toContain('Covered seating')
    expect(chips.text()).toContain('Large dogs OK')
    expect(chips.text()).toContain('Weekdays only')

    expect(wrapper.find('[data-testid="freshness-actions"]').exists()).toBe(false)
  })

  it('submits a single-tap confirmed check-in and supports undo', async () => {
    const confirmedAt = new Date().toISOString()
    fetchMock
      .mockResolvedValueOnce({
        freshness: {
          lastConfirmedAt: confirmedAt,
          confirmedCount: 1,
          recentTurnedAwayCount: 0,
          latestTurnedAwayAt: null,
          latestTurnedAwayReason: null,
          userCheckIn: { status: 'CONFIRMED', reason: null, updatedAt: confirmedAt },
        },
      })
      .mockResolvedValueOnce({
        freshness: {
          lastConfirmedAt: null,
          confirmedCount: 0,
          recentTurnedAwayCount: 0,
          latestTurnedAwayAt: null,
          latestTurnedAwayReason: null,
          userCheckIn: null,
        },
      })

    const wrapper = mount(PlaceFreshnessBar, {
      props: {
        isSignedIn: true,
        location: createMockLocation({ id: 'loc-42' }),
      },
    })

    await wrapper.find('[data-testid="checkin-confirmed"]').trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/locations/loc-42/check-in', {
      method: 'POST',
      body: { status: 'CONFIRMED' },
    })
    expect(wrapper.emitted('updated')).toHaveLength(1)
    expect(wrapper.find('[data-testid="checkin-undo"]').exists()).toBe(true)

    await wrapper.find('[data-testid="checkin-undo"]').trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenLastCalledWith('/api/locations/loc-42/check-in', {
      method: 'DELETE',
    })
    expect(wrapper.find('[data-testid="checkin-undo"]').exists()).toBe(false)
  })

  it('requires selecting one of the 4 inline reasons before submitting turned away', async () => {
    const reportedAt = new Date().toISOString()
    fetchMock.mockResolvedValueOnce({
      freshness: {
        lastConfirmedAt: null,
        confirmedCount: 0,
        recentTurnedAwayCount: 1,
        latestTurnedAwayAt: reportedAt,
        latestTurnedAwayReason: 'SIZE_BREED_LIMIT',
        userCheckIn: {
          status: 'TURNED_AWAY',
          reason: 'SIZE_BREED_LIMIT',
          updatedAt: reportedAt,
        },
      },
    })

    const wrapper = mount(PlaceFreshnessBar, {
      props: {
        isSignedIn: true,
        location: createMockLocation({ id: 'loc-42' }),
      },
    })

    await wrapper.find('[data-testid="checkin-turned-away"]').trigger('click')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="turned-away-reasons"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reason-NO_DOGS_ANYMORE"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reason-SIZE_BREED_LIMIT"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reason-DAY_TIME_RESTRICTION"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="reason-WEATHER_OUTDOOR_CLOSED"]').exists()).toBe(true)

    await wrapper.find('[data-testid="reason-SIZE_BREED_LIMIT"]').trigger('click')
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledWith('/api/locations/loc-42/check-in', {
      method: 'POST',
      body: { status: 'TURNED_AWAY', reason: 'SIZE_BREED_LIMIT' },
    })
    expect(wrapper.find('[data-testid="turned-away-reasons"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="freshness-strip"]').text()).toContain('Size/breed limit')
  })
})
