import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '~/stores/user'
import DiscoverablePromptModal from '~/components/people/DiscoverablePromptModal.vue'
import { createMockUser } from '../../fixtures/factories'

const fetchMock = vi.fn()
const navigateToMock = vi.fn()

describe('DiscoverablePromptModal', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    fetchMock.mockReset().mockResolvedValue({})
    navigateToMock.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal('navigateTo', navigateToMock)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useUserStore', useUserStore)
  })

  it('shows the exact opt-in question when open and dismisses on Not now', async () => {
    useUserStore().setUser(createMockUser({ id: 'u1', discoverable: false }))
    useUserStore().openDiscoverablePrompt()

    const wrapper = mount(DiscoverablePromptModal, {
      global: { stubs: { Teleport: true } },
    })

    expect(wrapper.text()).toContain('Want to be findable by other owners?')

    await wrapper.find('[data-testid="prompt-dismiss"]').trigger('click')
    await flushPromises()

    expect(useUserStore().discoverablePromptOpen).toBe(false)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/people-settings', {
      method: 'PATCH',
      body: { dismissDiscoverablePrompt: true },
    })
  })

  it('navigates to profile Meet people settings when opting in', async () => {
    useUserStore().setUser(createMockUser({ id: 'u2', discoverable: false }))
    useUserStore().openDiscoverablePrompt()

    const wrapper = mount(DiscoverablePromptModal, {
      global: { stubs: { Teleport: true } },
    })

    await wrapper.find('[data-testid="prompt-opt-in"]').trigger('click')
    await flushPromises()

    expect(useUserStore().discoverablePromptOpen).toBe(false)
    expect(navigateToMock).toHaveBeenCalledWith('/profile#meet-people')
  })
})
