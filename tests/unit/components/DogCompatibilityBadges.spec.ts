import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DogCompatibilityBadges from '~/components/dogs/DogCompatibilityBadges.vue'
import DogCardList from '~/components/dogs/DogCardList.vue'
import { createMockDog } from '../../fixtures/factories'

describe('DogCompatibilityBadges', () => {
  it('renders caution badges first, in a distinct warning style with an icon', () => {
    const wrapper = mount(DogCompatibilityBadges, {
      props: {
        dog: {
          getsAlongWith: 'BOTH',
          fineWithSizes: 'SMALL',
          playStyle: 'ROUGH_WRESTLY',
          meetingNewDogs: 'REACTIVE_ON_LEASH',
        },
      },
    })

    const badges = wrapper.findAll('li')
    expect(badges.map((b) => b.text())).toEqual([
      expect.stringMatching(/^⚠\s*Caution: Reactive on leash$/),
      'Good with both',
      'Rough & wrestly',
      'Fine with small dogs',
    ])
    expect(badges[0]!.attributes('data-testid')).toBe('dog-badge-caution')
    expect(badges[0]!.classes()).toEqual(expect.arrayContaining(['bg-amber-100', 'font-semibold']))
    for (const badge of badges.slice(1)) {
      expect(badge.attributes('data-testid')).toBe('dog-badge')
      expect(badge.classes()).toContain('bg-gray-100')
      expect(badge.text()).not.toContain('⚠')
    }
  })

  it('marks "Needs slow intro" as a caution badge', () => {
    const wrapper = mount(DogCompatibilityBadges, {
      props: { dog: { meetingNewDogs: 'NEEDS_SLOW_INTRO', playStyle: 'GENTLE' } },
    })
    expect(wrapper.find('[data-testid="dog-badge-caution"]').text()).toContain('Needs slow intro')
  })

  it('renders nothing when every fact is "Not sure"', () => {
    const wrapper = mount(DogCompatibilityBadges, {
      props: {
        dog: {
          getsAlongWith: 'NOT_SURE',
          fineWithSizes: 'NOT_SURE',
          playStyle: 'NOT_SURE',
          meetingNewDogs: 'NOT_SURE',
        },
      },
    })
    expect(wrapper.find('ul').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Not sure')
  })
})

describe('DogCardList', () => {
  it('shows a photo (square crop) or a paw fallback, the name and the meta line', () => {
    const wrapper = mount(DogCardList, {
      props: {
        dogs: [
          createMockDog({
            id: 'a',
            name: 'Bruno',
            photoUrl: 'https://res.cloudinary.com/demo/image/upload/only-paws/users/u/dogs/b.jpg',
          }),
          createMockDog({
            id: 'b',
            name: 'Coco',
            breed: null,
            sex: null,
            size: null,
            birthYear: null,
          }),
        ],
      },
    })

    const items = wrapper.findAll('[data-testid="dog-item"]')
    expect(items).toHaveLength(2)
    expect(items[0]!.find('img').attributes('src')).toContain('/upload/c_fill,g_face,w_96,h_96/')
    expect(items[0]!.find('img').attributes('alt')).toBe('Bruno')
    expect(items[0]!.find('[data-testid="dog-meta"]').text()).toBe('· Indie · M · Large · b. 2020')
    expect(items[1]!.find('img').exists()).toBe(false)
    expect(items[1]!.text()).toContain('🐾')
    expect(items[1]!.find('[data-testid="dog-meta"]').exists()).toBe(false)
  })

  it('renders nothing without dogs', () => {
    expect(
      mount(DogCardList, { props: { dogs: [] } })
        .find('ul')
        .exists()
    ).toBe(false)
    expect(
      mount(DogCardList, { props: { dogs: null } })
        .find('ul')
        .exists()
    ).toBe(false)
  })
})
