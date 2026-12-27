import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import AboutPage from '~/pages/about.vue'
import PrivacyPage from '~/pages/privacy.vue'
import TermsPage from '~/pages/terms.vue'
import ContactPage from '~/pages/contact.vue'

const useHead = vi.fn()
let supportContact = ''

const NuxtLinkStub = defineComponent({
  name: 'NuxtLink',
  props: { to: { type: String, required: true } },
  template: '<a :href="to"><slot /></a>',
})

function mountPage(component: unknown) {
  return mount(component, {
    global: { stubs: { NuxtLink: NuxtLinkStub } },
  })
}

describe('static pages', () => {
  beforeEach(() => {
    supportContact = ''
    useHead.mockClear()
    vi.stubGlobal('useHead', useHead)
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { supportContact } }))
  })

  it('about describes finding places and meeting local dog owners', () => {
    const wrapper = mountPage(AboutPage)
    expect(wrapper.text()).toContain('places')
    expect(wrapper.text()).toContain('meet local dog owners')
    expect(useHead).toHaveBeenCalledWith(expect.objectContaining({ title: expect.any(String) }))
  })

  it('privacy explains Clerk, submissions, approximate opt-in location, and deletion', () => {
    const wrapper = mountPage(PrivacyPage)
    const text = wrapper.text()

    expect(text).toContain('Clerk')
    expect(text).toMatch(/reviews/i)
    expect(text).toMatch(/photos/i)
    expect(text).toMatch(/opt-in/i)
    expect(text).toMatch(/1 km/)
    expect(text).toMatch(/exact location is never shown/i)
    expect(text).toContain('Open to meeting other owners')
    expect(text).toMatch(/opt out/i)
    expect(text).toMatch(/deletes the stored approximate location/i)
    expect(wrapper.find('a[href="/contact"]').exists()).toBe(true)
    expect(text).toMatch(/deletion/i)
  })

  it('terms include community guidelines', () => {
    const wrapper = mountPage(TermsPage)
    expect(wrapper.text()).toMatch(/community guidelines/i)
    expect(wrapper.text()).toMatch(/respectful/i)
    expect(wrapper.text()).toMatch(/spam/i)
  })

  it('contact renders a mailto link for an email support contact', () => {
    supportContact = 'help@onlypaws.example'
    const wrapper = mountPage(ContactPage)
    const text = wrapper.text()

    expect(text).toMatch(/bad listing/i)
    expect(text).toMatch(/privacy/i)
    expect(text).toMatch(/bug/i)
    expect(wrapper.find('form').exists()).toBe(false)

    const link = wrapper.find('a')
    expect(link.attributes('href')).toBe('mailto:help@onlypaws.example')
    expect(link.text()).toContain('help@onlypaws.example')
  })

  it('contact renders an external link for an https support contact', () => {
    supportContact = 'https://example.com/support'
    const wrapper = mountPage(ContactPage)
    const link = wrapper.find('a')

    expect(link.attributes('href')).toBe('https://example.com/support')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
  })

  it('contact renders an external link for an http support contact', () => {
    supportContact = 'http://example.com/support'
    const wrapper = mountPage(ContactPage)
    const link = wrapper.find('a')

    expect(link.attributes('href')).toBe('http://example.com/support')
    expect(link.attributes('target')).toBe('_blank')
  })

  it('contact shows a fallback when support contact is empty', () => {
    supportContact = ''
    const wrapper = mountPage(ContactPage)

    expect(wrapper.text()).toMatch(/support contact details are coming soon/i)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('does not require auth on the public static pages', () => {
    for (const page of ['about', 'privacy', 'terms', 'contact']) {
      const source = readFileSync(resolve(process.cwd(), `src/app/pages/${page}.vue`), 'utf8')
      expect(source).not.toContain('middleware')
    }
  })
})
