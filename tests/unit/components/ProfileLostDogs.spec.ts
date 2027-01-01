import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ProfileLostDogs from '~/components/profile/ProfileLostDogs.vue'
import { toOwnerLostDogPost } from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

const fetchMine = vi.fn()
const markFound = vi.fn()
const renew = vi.fn()
const navigateTo = vi.fn()

function mountSection() {
  return mount(ProfileLostDogs, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        LostDogFormModal: {
          name: 'LostDogFormModal',
          props: ['modelValue', 'post'],
          emits: ['saved'],
          template: '<div />',
        },
      },
    },
  })
}

describe('ProfileLostDogs', () => {
  beforeEach(() => {
    fetchMine
      .mockReset()
      .mockResolvedValue([
        toOwnerLostDogPost(createMockLostDogPost({ id: 'a' })),
        toOwnerLostDogPost(createMockLostDogPost({ id: 'b', expiresAt: new Date(0) })),
        toOwnerLostDogPost(createMockLostDogPost({ id: 'c', status: 'FOUND' })),
      ])
    markFound.mockReset().mockResolvedValue({})
    renew.mockReset().mockResolvedValue({})
    navigateTo.mockReset()
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('useLostDogs', () => ({ saving: ref(false), fetchMine, markFound, renew }))
  })

  it("lists the owner's alerts with their state", async () => {
    const wrapper = mountSection()
    await flushPromises()

    const items = wrapper.findAll('[data-testid="profile-lost-item"]')
    expect(items).toHaveLength(3)
    expect(items[0].text()).toContain('Active')
    expect(items[1].text()).toContain('Expired')
    expect(items[2].text()).toContain('Found')
  })

  it('renews an expired alert in one tap and reloads', async () => {
    const wrapper = mountSection()
    await flushPromises()

    await wrapper.find('[data-testid="profile-lost-renew"]').trigger('click')
    await flushPromises()

    expect(renew).toHaveBeenCalledWith('b')
    expect(fetchMine).toHaveBeenCalledTimes(2)
  })

  it('marks an active alert found', async () => {
    const wrapper = mountSection()
    await flushPromises()

    const button = wrapper.findAll('button').find((b) => b.text() === 'Mark found')
    await button?.trigger('click')
    await flushPromises()

    expect(markFound).toHaveBeenCalledWith('a')
  })

  it('opens the report form and lands on the new public page after creating', async () => {
    const wrapper = mountSection()
    await flushPromises()

    await wrapper.find('[data-testid="profile-report-lost"]').trigger('click')
    const modal = wrapper.findComponent({ name: 'LostDogFormModal' })
    expect(modal.props('modelValue')).toBe(true)
    expect(modal.props('post')).toBeNull()

    modal.vm.$emit('saved', { id: 'new-1' })
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledWith('/lost/new-1?shared=new')
  })
})
