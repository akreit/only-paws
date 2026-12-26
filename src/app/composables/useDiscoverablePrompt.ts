const PROMPT_STORAGE_PREFIX = 'only-paws:discoverable-prompt-dismissed:'

function storageKey(userId: string) {
  return `${PROMPT_STORAGE_PREFIX}${userId}`
}

function isLocallyDismissed(userId: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false
  try {
    return window.localStorage.getItem(storageKey(userId)) === '1'
  } catch {
    return false
  }
}

function markLocallyDismissed(userId: string) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(storageKey(userId), '1')
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/**
 * Manages the one-time contextual opt-in prompt ("Want to be findable by other owners?").
 * Never triggered at signup — only after the user's first meaningful action
 * (first place saved or first profile viewed) while discoverable is still false.
 */
export function useDiscoverablePrompt() {
  const userStore = useUserStore()

  const isOpen = computed({
    get: () => userStore.discoverablePromptOpen,
    set: (value: boolean) => {
      if (value) userStore.openDiscoverablePrompt()
      else userStore.closeDiscoverablePrompt()
    },
  })

  function canShowPrompt(): boolean {
    const user = userStore.user
    if (!user) return false
    if (user.discoverable) return false
    if (user.discoverablePromptDismissed) return false
    if (isLocallyDismissed(user.id)) return false
    return true
  }

  /** Call after a meaningful action (saving a place or viewing another owner's profile). */
  function triggerAfterMeaningfulAction(): boolean {
    if (!canShowPrompt()) return false
    // Showing is not a dismissal: localStorage is written only when the user chooses
    userStore.openDiscoverablePrompt()
    return true
  }

  /** Persists dismissal so the prompt is never shown again. */
  async function dismissPrompt() {
    const user = userStore.user
    userStore.closeDiscoverablePrompt()
    if (!user) return

    markLocallyDismissed(user.id)
    if (!user.discoverablePromptDismissed) {
      userStore.setUser({ ...user, discoverablePromptDismissed: true })
    }

    try {
      await $fetch('/api/users/people-settings', {
        method: 'PATCH',
        body: { dismissDiscoverablePrompt: true },
      })
    } catch {
      // Local dismissal already prevents repeat prompting in this browser
    }
  }

  return {
    isOpen,
    canShowPrompt,
    triggerAfterMeaningfulAction,
    dismissPrompt,
  }
}
