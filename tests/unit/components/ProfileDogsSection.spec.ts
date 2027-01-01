import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ProfileDogsSection from '~/components/profile/ProfileDogsSection.vue'
import type { DogProfile } from '~/types'
import { createMockDog } from '../../fixtures/factories'

const removeDog = vi.fn()
const dogs = ref<DogProfile[]>([])

function makeDogs(count: number): DogProfile[] {
  return Array.from({ length: count }, (_, i) =>
    createMockDog({ id: `d${i}`, name: `Dog ${i}` })
  ) as unknown as DogProfile[]
}

function mountSection() {
  return mount(ProfileDogsSection, {
    global: {
      stubs: {
        DogFormModal: {
          name: 'DogFormModal',
          props: ['modelValue', 'dog'],
          template: '<div data-testid="dog-form-stub" />',
        },
      },
    },
  })
}

describe('ProfileDogsSection', () => {
  beforeEach(() => {
    removeDog.mockReset().mockResolvedValue(undefined)
    dogs.value = makeDogs(2)
    vi.stubGlobal('useDogs', () => ({ dogs, saving: ref(false), removeDog }))
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true)
    )
  })

  it("lists the user's dogs with edit and remove actions", () => {
    const wrapper = mountSection()

    expect(wrapper.text()).toContain('Your dogs')
    const items = wrapper.findAll('[data-testid="profile-dog-item"]')
    expect(items).toHaveLength(2)
    expect(items[0]!.text()).toContain('Dog 0')
    expect(items[0]!.find('[data-testid="edit-dog"]').exists()).toBe(true)
    expect(items[0]!.find('[data-testid="remove-dog"]').exists()).toBe(true)
  })

  it('shows an empty state with the add button enabled', () => {
    dogs.value = []
    const wrapper = mountSection()

    expect(wrapper.text()).toContain('No dogs yet')
    expect(wrapper.find('[data-testid="add-dog"]').attributes('disabled')).toBeUndefined()
  })

  it('opens the form empty for a new dog', async () => {
    const wrapper = mountSection()
    await wrapper.find('[data-testid="add-dog"]').trigger('click')

    const form = wrapper.findComponent({ name: 'DogFormModal' })
    expect(form.props('modelValue')).toBe(true)
    expect(form.props('dog')).toBeNull()
  })

  it('opens the form prefilled for editing', async () => {
    const wrapper = mountSection()
    await wrapper.findAll('[data-testid="edit-dog"]')[1]!.trigger('click')

    const form = wrapper.findComponent({ name: 'DogFormModal' })
    expect(form.props('modelValue')).toBe(true)
    expect(form.props('dog')).toMatchObject({ id: 'd1' })
  })

  it('removes a dog after confirmation', async () => {
    const wrapper = mountSection()
    await wrapper.findAll('[data-testid="remove-dog"]')[0]!.trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith('Remove Dog 0 from your profile?')
    expect(removeDog).toHaveBeenCalledWith('d0')
  })

  it('keeps the dog when removal is cancelled', async () => {
    vi.stubGlobal(
      'confirm',
      vi.fn(() => false)
    )
    const wrapper = mountSection()
    await wrapper.findAll('[data-testid="remove-dog"]')[0]!.trigger('click')

    expect(removeDog).not.toHaveBeenCalled()
  })

  it('disables adding at 5 dogs and explains the limit', async () => {
    dogs.value = makeDogs(5)
    const wrapper = mountSection()

    const add = wrapper.find('[data-testid="add-dog"]')
    expect(add.attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-testid="dog-limit"]').text()).toContain('maximum of 5 dogs')

    await add.trigger('click')
    expect(wrapper.findComponent({ name: 'DogFormModal' }).props('modelValue')).toBe(false)
  })

  it('allows adding a 5th dog', () => {
    dogs.value = makeDogs(4)
    const wrapper = mountSection()
    expect(wrapper.find('[data-testid="add-dog"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[data-testid="dog-limit"]').exists()).toBe(false)
  })
})
