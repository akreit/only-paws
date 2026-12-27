import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import LandingPage from '~/pages/index.vue'

describe('landing page', () => {
  beforeEach(() => {
    vi.stubGlobal('useHead', vi.fn())
    vi.stubGlobal('onMounted', vi.fn())
    vi.stubGlobal('useAuth', () => ({ isSignedIn: false }))
    vi.stubGlobal('useLocations', () => ({
      fetchLocations: vi.fn(),
      locations: [],
      loading: false,
    }))
    vi.stubGlobal('useMap', () => ({ preloadMap: vi.fn() }))
  })

  it('uses a tagline about dog-friendly places and meeting local dog owners', () => {
    const wrapper = mount(LandingPage, {
      global: {
        stubs: {
          NuxtLink: { template: '<a><slot /></a>' },
          Button: { template: '<button><slot /></button>' },
        },
      },
    })

    const heading = wrapper.find('h1')
    expect(heading.text()).toContain('Discover dog-friendly places & meet local dog owners')
    expect(heading.classes()).toEqual(
      expect.arrayContaining(['text-4xl', 'sm:text-5xl', 'md:text-6xl'])
    )
  })
})
