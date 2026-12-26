import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '~/stores/user'
import { useNotificationsStore } from '~/stores/notifications'
import { useDiscoverablePrompt } from '~/composables/useDiscoverablePrompt'
import { useFavorites } from '~/composables/useFavorites'
import { createMockUser } from '../../fixtures/factories'

const fetchMock = vi.fn()
vi.mock('~/utils/locations-cache', () => ({ markLocationsChanged: vi.fn() }))

describe('useDiscoverablePrompt', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    fetchMock.mockReset().mockResolvedValue({})
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('useUserStore', useUserStore)
    vi.stubGlobal('useNotificationsStore', useNotificationsStore)
  })

  it('is closed by default (never appears at signup before a meaningful action)', () => {
    useUserStore().setUser(
      createMockUser({ discoverable: false, discoverablePromptDismissed: false })
    )
    const { isOpen } = useDiscoverablePrompt()
    expect(isOpen.value).toBe(false)
  })

  it('opens once after the first meaningful action and never a second time', () => {
    useUserStore().setUser(
      createMockUser({ id: 'u1', discoverable: false, discoverablePromptDismissed: false })
    )
    const { isOpen, triggerAfterMeaningfulAction } = useDiscoverablePrompt()

    expect(triggerAfterMeaningfulAction()).toBe(true)
    expect(isOpen.value).toBe(true)

    useUserStore().closeDiscoverablePrompt()
    expect(triggerAfterMeaningfulAction()).toBe(false)
    expect(isOpen.value).toBe(false)
  })

  it('does not open when discoverable is already on or already dismissed on the server', () => {
    useUserStore().setUser(createMockUser({ id: 'u2', discoverable: true }))
    const { triggerAfterMeaningfulAction } = useDiscoverablePrompt()
    expect(triggerAfterMeaningfulAction()).toBe(false)

    useUserStore().setUser(
      createMockUser({ id: 'u3', discoverable: false, discoverablePromptDismissed: true })
    )
    expect(triggerAfterMeaningfulAction()).toBe(false)
  })

  it('dismissPrompt closes the modal and persists dismissal via PATCH /api/users/people-settings', async () => {
    useUserStore().setUser(
      createMockUser({ id: 'u4', discoverable: false, discoverablePromptDismissed: false })
    )
    const { isOpen, triggerAfterMeaningfulAction, dismissPrompt } = useDiscoverablePrompt()

    triggerAfterMeaningfulAction()
    expect(isOpen.value).toBe(true)

    await dismissPrompt()

    expect(isOpen.value).toBe(false)
    expect(useUserStore().user?.discoverablePromptDismissed).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith('/api/users/people-settings', {
      method: 'PATCH',
      body: { dismissDiscoverablePrompt: true },
    })
  })

  it('triggers automatically when a user saves their first place via useFavorites().addFavorite()', async () => {
    useUserStore().setUser(
      createMockUser({ id: 'u5', discoverable: false, discoverablePromptDismissed: false })
    )
    const { addFavorite } = useFavorites()

    await addFavorite('loc_1')

    expect(useUserStore().discoverablePromptOpen).toBe(true)
  })
})
