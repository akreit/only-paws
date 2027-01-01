import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '~/stores/user'
import PersonProfilePage from '~/pages/people/[id].vue'
import { createMockDog, createMockUser } from '../../fixtures/factories'
import { instagramProfileUrl } from '#shared/utils/instagram'

const fetchPersonProfile = vi.fn()
const sendChatRequest = vi.fn()
const respondToChatRequest = vi.fn()
const isSignedIn = ref(true)
const isLoaded = ref(true)
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)

const targetPerson = {
  id: 'p1',
  username: 'elena',
  avatarUrl: null,
  profilePhotoUrl: null,
  bio: 'Early morning walks',
  homeCity: 'Toronto',
  neighborhood: 'Trinity Bellwoods',
  hasDog: true,
  dogs: [
    createMockDog({
      id: 'd-pepper',
      name: 'Pepper',
      breed: 'Australian Shepherd',
      sex: 'FEMALE',
      size: 'MEDIUM',
      birthYear: 2019,
      photoUrl: 'https://res.cloudinary.com/demo/image/upload/only-paws/users/p1/dogs/pepper.jpg',
      getsAlongWith: 'MALES',
      playStyle: 'MIXED',
      meetingNewDogs: 'REACTIVE_ON_LEASH',
    }),
  ],
  lookingFor: ['FRIENDS'],
  discoverable: true,
}

function mountPage() {
  return mount(PersonProfilePage, {
    global: { stubs: { NuxtLink: { template: '<a><slot /></a>' } } },
  })
}

describe('people/[id] page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    fetchPersonProfile.mockReset()
    sendChatRequest.mockReset()
    respondToChatRequest.mockReset()
    isSignedIn.value = true
    isLoaded.value = true
    loading.value = false
    saving.value = false
    error.value = null
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useHead', vi.fn())
    vi.stubGlobal('useRoute', () => ({ params: { id: 'p1' } }))
    vi.stubGlobal('useUserStore', useUserStore)
    vi.stubGlobal('instagramProfileUrl', instagramProfileUrl)
    vi.stubGlobal('useAuth', () => ({ isSignedIn, isLoaded }))
    vi.stubGlobal('usePeople', () => ({
      loading,
      saving,
      error,
      fetchPersonProfile,
      sendChatRequest,
      respondToChatRequest,
    }))
  })

  it('shows Request to chat button when both toggles are on (canRequestChat=true) and sends a request', async () => {
    useUserStore().setUser(createMockUser({ id: 'me', discoverable: true }))
    fetchPersonProfile.mockResolvedValue({
      person: targetPerson,
      canRequestChat: true,
      chatRequest: null,
    })
    sendChatRequest.mockResolvedValue({
      id: 'cr_1',
      senderId: 'me',
      recipientId: 'p1',
      message: 'See you at 6am!',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      otherUser: targetPerson,
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[data-testid="open-to-meeting-badge"]').text()).toContain(
      'Open to meeting'
    )
    const dog = wrapper.find('[data-testid="person-dogs"] [data-testid="dog-item"]')
    expect(dog.find('[data-testid="dog-name"]').text()).toBe('Pepper')
    expect(dog.find('[data-testid="dog-meta"]').text()).toBe(
      '· Australian Shepherd · F · Medium · b. 2019'
    )
    expect(dog.find('img').attributes('src')).toContain('/image/upload/c_fill')
    const badges = dog.findAll('li')
    expect(badges[0]!.attributes('data-testid')).toBe('dog-badge-caution')
    expect(badges.map((b) => b.text())).toEqual([
      expect.stringContaining('Reactive on leash'),
      'Good with males',
      'Mixed play',
    ])
    expect(wrapper.text()).toContain('Trinity Bellwoods, Toronto')

    await wrapper.find('[data-testid="request-to-chat-btn"]').trigger('click')
    await wrapper.find('#chat-request-note').setValue('See you at 6am!')
    await wrapper.find('[data-testid="chat-request-form"]').trigger('submit')
    await flushPromises()

    expect(sendChatRequest).toHaveBeenCalledWith('p1', 'See you at 6am!')
    expect(wrapper.find('[data-testid="chat-request-pending"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="request-to-chat-btn"]').exists()).toBe(false)
  })

  it('hides Request to chat and triggers one-time opt-in prompt when viewer toggle is off', async () => {
    useUserStore().setUser(
      createMockUser({ id: 'me', discoverable: false, discoverablePromptDismissed: false })
    )
    fetchPersonProfile.mockResolvedValue({
      person: targetPerson,
      canRequestChat: false,
      chatRequest: null,
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[data-testid="request-to-chat-btn"]').exists()).toBe(false)
    expect(useUserStore().discoverablePromptOpen).toBe(true)
  })

  it('renders Accept and Decline controls for an incoming pending request', async () => {
    useUserStore().setUser(createMockUser({ id: 'me', discoverable: true }))
    fetchPersonProfile.mockResolvedValue({
      person: targetPerson,
      canRequestChat: false,
      chatRequest: {
        id: 'cr_in',
        senderId: 'p1',
        recipientId: 'me',
        message: 'Dog park this weekend?',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        otherUser: targetPerson,
      },
    })
    respondToChatRequest.mockResolvedValue({
      id: 'cr_in',
      senderId: 'p1',
      recipientId: 'me',
      message: 'Dog park this weekend?',
      status: 'ACCEPTED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      otherUser: targetPerson,
    })

    const wrapper = mountPage()
    await flushPromises()

    await wrapper.find('[data-testid="accept-chat-request"]').trigger('click')
    await flushPromises()

    expect(respondToChatRequest).toHaveBeenCalledWith('cr_in', 'ACCEPTED')
    const accepted = wrapper.find('[data-testid="chat-request-accepted"]')
    expect(accepted.exists()).toBe(true)
    expect(accepted.text()).toBe('Chat request accepted.')
    expect(accepted.text()).not.toContain('connected')
  })

  it('shows the Instagram handle only in the accepted state when one is set', async () => {
    useUserStore().setUser(createMockUser({ id: 'me', discoverable: true }))
    fetchPersonProfile.mockResolvedValue({
      person: { ...targetPerson, instagramHandle: 'elena.paws' },
      canRequestChat: false,
      chatRequest: {
        id: 'cr_ok',
        senderId: 'me',
        recipientId: 'p1',
        message: null,
        status: 'ACCEPTED',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        otherUser: targetPerson,
      },
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[data-testid="chat-request-accepted"]').text()).toContain(
      'Chat request accepted — reach out on Instagram'
    )
    expect(wrapper.find('[data-testid="accepted-instagram-link"]').text()).toBe('@elena.paws')
  })

  it('says a declined request cannot be sent again', async () => {
    useUserStore().setUser(createMockUser({ id: 'me', discoverable: true }))
    fetchPersonProfile.mockResolvedValue({
      person: targetPerson,
      canRequestChat: false,
      chatRequest: {
        id: 'cr_no',
        senderId: 'me',
        recipientId: 'p1',
        message: null,
        status: 'DECLINED',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        otherUser: targetPerson,
      },
    })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[data-testid="chat-request-declined"]').text()).toBe(
      'This chat request was declined and cannot be sent again.'
    )
    expect(wrapper.find('[data-testid="request-to-chat-btn"]').exists()).toBe(false)
  })
})
