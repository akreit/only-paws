import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import LostDogMapPreviewCard from '~/components/lost/LostDogMapPreviewCard.vue'
import { toPublicLostDogPost } from '#shared/utils/lost-dogs'
import { createMockLostDogPost } from '../../fixtures/factories'

describe('LostDogMapPreviewCard', () => {
  const post = toPublicLostDogPost(createMockLostDogPost())

  function mountCard() {
    return mount(LostDogMapPreviewCard, {
      props: { post },
      global: {
        stubs: {
          NuxtLink: { props: ['to'], template: '<a :href="to" v-bind="$attrs"><slot /></a>' },
        },
      },
    })
  }

  it('shows the photo, last-seen info and a link to the public page', () => {
    const wrapper = mountCard()

    expect(wrapper.text()).toContain('LOST')
    expect(wrapper.text()).toContain('Biscuit')
    expect(wrapper.text()).toContain('Last seen near Kreuzberg, Berlin · 2 hours ago')
    expect(wrapper.find('img').attributes('src')).toContain('c_fill,w_200,h_200')
    expect(wrapper.find('[data-testid="lost-dog-preview-link"]').attributes('href')).toBe(
      '/lost/lost-1'
    )
  })

  it('emits dismiss from the close button', async () => {
    const wrapper = mountCard()
    await wrapper.find('button[aria-label="Close lost dog preview"]').trigger('click')
    expect(wrapper.emitted('dismiss')).toHaveLength(1)
  })
})
