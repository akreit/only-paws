import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import DogFormModal from '~/components/profile/DogFormModal.vue'
import { createMockDog } from '../../fixtures/factories'

const createDog = vi.fn()
const updateDog = vi.fn()
const uploadDogPhoto = vi.fn()
const PHOTO_URL = 'https://res.cloudinary.com/demo/image/upload/only-paws/users/u1/dogs/new.jpg'

function mountModal(props: Record<string, unknown> = {}) {
  return mount(DogFormModal, {
    props: { modelValue: true, ...props },
    global: { stubs: { teleport: true } },
  })
}

async function choosePhoto(wrapper: ReturnType<typeof mountModal>) {
  const input = wrapper.find('[data-testid="dog-photo-input"]')
  const file = new File(['x'], 'dog.png', { type: 'image/png' })
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

const checked = (wrapper: ReturnType<typeof mountModal>, testId: string) =>
  wrapper.find(`[data-testid="${testId}"]`).attributes('aria-checked')

describe('DogFormModal', () => {
  beforeEach(() => {
    createDog.mockReset().mockImplementation(async (input) => ({ id: 'new-1', ...input }))
    updateDog.mockReset().mockImplementation(async (id, input) => ({ id, ...input }))
    uploadDogPhoto
      .mockReset()
      .mockResolvedValue({ url: PHOTO_URL, publicId: 'only-paws/users/u1/dogs/new', format: 'png' })
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('useDogs', () => ({ saving: ref(false), createDog, updateDog, uploadDogPhoto }))
  })

  it('uses one-tap chips (no dropdowns) with every fact defaulting to "Not sure"', () => {
    const wrapper = mountModal()

    expect(wrapper.find('select').exists()).toBe(false)
    for (const field of ['getsAlongWith', 'fineWithSizes', 'playStyle', 'meetingNewDogs']) {
      expect(checked(wrapper, `chip-${field}-NOT_SURE`)).toBe('true')
    }
    expect(wrapper.findAll('[role="radiogroup"]')).toHaveLength(6)
    expect(wrapper.text()).toContain('Gets along with')
    expect(wrapper.text()).toContain('Fine with')
    expect(wrapper.text()).toContain('Play style')
    expect(wrapper.text()).toContain('Meeting new dogs')
    expect(wrapper.text()).toContain('Needs a slow intro')
    expect(wrapper.text()).toContain('Reactive on leash')
    expect(wrapper.find('#dog-breed').attributes('placeholder')).toBe('e.g. Mixed / indie, Beagle')
    // Sex and size start unset
    expect(checked(wrapper, 'chip-sex-MALE')).toBe('false')
    expect(checked(wrapper, 'chip-size-LARGE')).toBe('false')
  })

  it('requires a name and does not submit without one', async () => {
    const wrapper = mountModal()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain("Your dog's name is required")
    expect(createDog).not.toHaveBeenCalled()
  })

  it('rejects an out-of-range birth year', async () => {
    const wrapper = mountModal()
    await wrapper.find('#dog-name').setValue('Bruno')
    await wrapper.find('#dog-birth-year').setValue('1990')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Birth year must be a year between 1995')
    expect(createDog).not.toHaveBeenCalled()
  })

  it('creates a dog from chip taps, with an uploaded photo', async () => {
    const wrapper = mountModal()
    await wrapper.find('#dog-name').setValue(' Bruno ')
    await wrapper.find('#dog-breed').setValue('Indie')
    await wrapper.find('#dog-birth-year').setValue('2020')
    await wrapper.find('[data-testid="chip-sex-MALE"]').trigger('click')
    await wrapper.find('[data-testid="chip-size-LARGE"]').trigger('click')
    await wrapper.find('[data-testid="chip-getsAlongWith-FEMALES"]').trigger('click')
    await wrapper.find('[data-testid="chip-meetingNewDogs-NEEDS_SLOW_INTRO"]').trigger('click')
    await choosePhoto(wrapper)

    expect(checked(wrapper, 'chip-getsAlongWith-FEMALES')).toBe('true')
    expect(checked(wrapper, 'chip-getsAlongWith-NOT_SURE')).toBe('false')
    expect(wrapper.find('img').attributes('src')).toBe(PHOTO_URL)

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(createDog).toHaveBeenCalledWith({
      name: 'Bruno',
      breed: 'Indie',
      sex: 'MALE',
      size: 'LARGE',
      birthYear: 2020,
      getsAlongWith: 'FEMALES',
      fineWithSizes: 'NOT_SURE',
      playStyle: 'NOT_SURE',
      meetingNewDogs: 'NEEDS_SLOW_INTRO',
      photoPublicId: 'only-paws/users/u1/dogs/new',
      photoFormat: 'png',
    })
    expect(wrapper.emitted('saved')?.[0]?.[0]).toMatchObject({ id: 'new-1', name: 'Bruno' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })

  it('toggles sex and size chips off when tapped again; facts stay set', async () => {
    const wrapper = mountModal()
    const male = wrapper.find('[data-testid="chip-sex-MALE"]')
    await male.trigger('click')
    expect(male.attributes('aria-checked')).toBe('true')
    await male.trigger('click')
    expect(male.attributes('aria-checked')).toBe('false')

    const gentle = wrapper.find('[data-testid="chip-playStyle-GENTLE"]')
    await gentle.trigger('click')
    await gentle.trigger('click')
    expect(gentle.attributes('aria-checked')).toBe('true')
  })

  it('prefills an existing dog and saves edits, clearing a removed photo', async () => {
    const dog = createMockDog({
      id: 'd1',
      name: 'Coco',
      breed: 'Beagle',
      sex: 'FEMALE',
      size: 'SMALL',
      birthYear: 2021,
      playStyle: 'ROUGH_WRESTLY',
      photoUrl: 'https://res.cloudinary.com/demo/image/upload/only-paws/users/u1/dogs/coco.jpg',
    })
    const wrapper = mountModal({ dog })

    expect((wrapper.find('#dog-name').element as HTMLInputElement).value).toBe('Coco')
    expect((wrapper.find('#dog-birth-year').element as HTMLInputElement).value).toBe('2021')
    expect(checked(wrapper, 'chip-sex-FEMALE')).toBe('true')
    expect(checked(wrapper, 'chip-playStyle-ROUGH_WRESTLY')).toBe('true')
    expect(checked(wrapper, 'chip-meetingNewDogs-NOT_SURE')).toBe('true')

    await wrapper.find('[data-testid="dog-photo-remove"]').trigger('click')
    await wrapper.find('[data-testid="chip-meetingNewDogs-EASYGOING"]').trigger('click')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(updateDog).toHaveBeenCalledWith(
      'd1',
      expect.objectContaining({ name: 'Coco', meetingNewDogs: 'EASYGOING', clearPhoto: true })
    )
    expect(updateDog.mock.calls[0]![1]).not.toHaveProperty('photoPublicId')
  })

  it('shows the server error and stays open when saving fails', async () => {
    createDog.mockRejectedValue({ data: { message: 'You can add at most 5 dogs' } })
    const wrapper = mountModal()
    await wrapper.find('#dog-name').setValue('Six')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('You can add at most 5 dogs')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('keeps the form usable when a photo upload fails', async () => {
    uploadDogPhoto.mockRejectedValue(new Error('Upload failed'))
    const wrapper = mountModal()
    await choosePhoto(wrapper)

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('[data-testid="dog-submit"]').attributes('disabled')).toBeUndefined()
  })
})
