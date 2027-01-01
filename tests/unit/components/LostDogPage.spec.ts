import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, onMounted, ref, Suspense, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import LostDogPage from '~/pages/lost/[id].vue'
import { toPublicLostDogPost } from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

const DAY = 24 * 60 * 60 * 1000
const data = ref<Record<string, unknown> | null>(null)
const refresh = vi.fn()
const markFound = vi.fn()
const renew = vi.fn()
const fetchMine = vi.fn()
const useSeoMeta = vi.fn()
const isSignedIn = ref(false)
const query = ref<Record<string, string>>({})

function pageData(overrides: Record<string, unknown> = {}, isOwner = false) {
  return { ...toPublicLostDogPost(createMockLostDogPost(overrides)), isOwner }
}

async function mountPage() {
  const Wrapper = defineComponent({
    render: () => h(Suspense, null, { default: () => h(LostDogPage) }),
  })
  const wrapper = mount(Wrapper, {
    global: {
      stubs: {
        NuxtLink: {
          props: ['to'],
          template: '<a :href="to" v-bind="$attrs"><slot /></a>',
        },
        LostDogFormModal: {
          name: 'LostDogFormModal',
          props: ['modelValue', 'post'],
          template: '<div data-testid="edit-modal" />',
        },
      },
    },
  })
  await flushPromises()
  return wrapper
}

/** Evaluates the reactive getters passed to useSeoMeta. */
function seoMeta() {
  const input = useSeoMeta.mock.calls.at(-1)?.[0] as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(input).map(([key, value]) => [
      key,
      typeof value === 'function' ? (value as () => unknown)() : value,
    ])
  )
}

describe('/lost/[id] page', () => {
  beforeEach(() => {
    data.value = pageData()
    isSignedIn.value = false
    query.value = {}
    refresh.mockReset().mockResolvedValue(undefined)
    markFound.mockReset().mockResolvedValue({})
    renew.mockReset().mockResolvedValue({})
    fetchMine.mockReset()
    useSeoMeta.mockReset()
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('useSeoMeta', useSeoMeta)
    vi.stubGlobal('useRoute', () => ({
      params: { id: 'lost-1' },
      get query() {
        return query.value
      },
    }))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { googleMapsApiKey: 'maps-key' } }))
    vi.stubGlobal('useRequestURL', () => new URL('https://onlypaws.example/lost/lost-1'))
    vi.stubGlobal('useRequestEvent', () => undefined)
    vi.stubGlobal('useAuth', () => ({ isSignedIn }))
    vi.stubGlobal(
      'useFetch',
      vi.fn(async () => ({ data, refresh }))
    )
    vi.stubGlobal('useNotificationsStore', () => ({ error: vi.fn() }))
    vi.stubGlobal('useLostDogs', () => ({
      saving: ref(false),
      fetchMine,
      markFound,
      renew,
    }))
  })

  it('active with phone: LOST, last-seen line, static map, Call and WhatsApp buttons', async () => {
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-status"]').text()).toBe('LOST')
    expect(wrapper.find('h1').text()).toBe('Biscuit')
    expect(wrapper.find('[data-testid="lost-last-seen"]').text()).toMatch(
      /^Last seen near Kreuzberg, Berlin · 2 hours ago \(.+\)$/
    )
    expect(wrapper.find('[data-testid="lost-call"]').attributes('href')).toBe('tel:+15551234567')
    expect(wrapper.find('[data-testid="lost-whatsapp"]').attributes('href')).toBe(
      'https://wa.me/15551234567'
    )
    const map = wrapper.find('[data-testid="lost-static-map"]').attributes('src')
    expect(map).toContain('maps.googleapis.com/maps/api/staticmap')
    expect(wrapper.find('[data-testid="lost-share"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Red collar, scared')
    expect(wrapper.find('[data-testid="lost-owner-controls"]').exists()).toBe(false)
  })

  it('switches between photos', async () => {
    const wrapper = await mountPage()

    const main = () => wrapper.find('[data-testid="lost-main-photo"]').attributes('src')
    expect(main()).toContain('biscuit.jpg')
    await wrapper.findAll('[data-testid="lost-thumbs"] button')[1].trigger('click')
    expect(main()).toContain('biscuit-2.jpg')
  })

  it('omits WhatsApp when the owner turned it off', async () => {
    data.value = pageData({ offerWhatsApp: false })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-call"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="lost-whatsapp"]').exists()).toBe(false)
  })

  it('active without phone: no contact buttons and no "tap to call" preview', async () => {
    data.value = pageData({ showPhone: false })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-contact"]').exists()).toBe(false)
    expect(wrapper.html()).not.toContain('5551234567')
    expect(seoMeta().ogDescription).toBe('Last seen near Kreuzberg, Berlin, 2 hours ago.')
  })

  it('sets link-preview tags with the absolute photo and page URL', async () => {
    await mountPage()
    const meta = seoMeta()

    expect(meta.ogTitle).toBe('LOST: Biscuit')
    expect(meta.twitterTitle).toBe('LOST: Biscuit')
    expect(meta.ogDescription).toBe(
      'Last seen near Kreuzberg, Berlin, 2 hours ago. Tap to call the owner.'
    )
    expect(meta.ogImage).toMatch(/^https:\/\/res\.cloudinary\.com\//)
    expect(meta.twitterImage).toBe(meta.ogImage)
    expect(meta.ogUrl).toBe('https://onlypaws.example/lost/lost-1')
    expect(meta.twitterCard).toBe('summary_large_image')
  })

  it('found: shows "FOUND — back home" and no phone anywhere', async () => {
    data.value = pageData({ status: 'FOUND', foundAt: new Date() })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-status"]').text()).toBe('FOUND — back home')
    expect(wrapper.find('[data-testid="lost-contact"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="lost-share"]').exists()).toBe(false)
    expect(wrapper.html()).not.toContain('5551234567')
    expect(seoMeta().ogTitle).toBe('FOUND: Biscuit')
  })

  it('expired: shows the expired notice and no contact buttons', async () => {
    data.value = pageData({ expiresAt: new Date(Date.now() - DAY) })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-status"]').text()).toBe('This alert has expired')
    expect(wrapper.find('[data-testid="lost-contact"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="lost-renew"]').exists()).toBe(false)
    expect(seoMeta().ogTitle).toBe('EXPIRED: Biscuit')
    expect(seoMeta().ogDescription).toContain('This alert has expired.')
  })

  it('links the report action to /contact', async () => {
    const wrapper = await mountPage()
    expect(wrapper.find('[data-testid="lost-report"]').attributes('href')).toBe('/contact')
  })

  it('shows a not-found message for unknown alerts', async () => {
    data.value = null
    const wrapper = await mountPage()
    expect(wrapper.find('[data-testid="lost-not-found"]').exists()).toBe(true)
  })

  it('owner of an active alert can mark it found', async () => {
    data.value = pageData({}, true)
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-owner-controls"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="lost-renew"]').exists()).toBe(false)
    await wrapper.find('[data-testid="lost-mark-found"]').trigger('click')
    await flushPromises()

    expect(markFound).toHaveBeenCalledWith('lost-1')
    expect(refresh).toHaveBeenCalled()
  })

  it('owner of an expired alert gets a one-tap renew', async () => {
    data.value = pageData({ expiresAt: new Date(Date.now() - DAY) }, true)
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-mark-found"]').exists()).toBe(false)
    await wrapper.find('[data-testid="lost-renew"]').trigger('click')
    await flushPromises()

    expect(renew).toHaveBeenCalledWith('lost-1')
    expect(refresh).toHaveBeenCalled()
  })

  it('owner edits from the owner-only copy (with phone)', async () => {
    data.value = pageData({ showPhone: false }, true)
    const ownerCopy = { id: 'lost-1', contactPhone: '+15551234567', showPhone: false }
    fetchMine.mockResolvedValue([ownerCopy])
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="lost-edit"]').trigger('click')
    await flushPromises()

    const modal = wrapper.findComponent({ name: 'LostDogFormModal' })
    expect(modal.props('modelValue')).toBe(true)
    expect(modal.props('post')).toEqual(ownerCopy)
  })

  it('highlights sharing right after creation and copies the link', async () => {
    query.value = { shared: 'new' }
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="lost-share"]').text()).toContain('Your alert is live')
    await wrapper.find('[data-testid="lost-copy-link"]').trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith('https://onlypaws.example/lost/lost-1')
    expect(wrapper.find('[data-testid="lost-copy-link"]').text()).toBe('Link copied!')
  })

  it('uses the native share sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="lost-share-btn"]').trigger('click')
    await flushPromises()

    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'LOST: Biscuit',
        url: 'https://onlypaws.example/lost/lost-1',
      })
    )
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
  })
})
