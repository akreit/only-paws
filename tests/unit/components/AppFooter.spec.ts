import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import AppFooter from '~/components/layout/AppFooter.vue'

const NuxtLinkStub = defineComponent({
  name: 'NuxtLink',
  props: {
    to: { type: String, required: true },
  },
  template: '<a :href="to"><slot /></a>',
})

function pageFileExists(to: string) {
  const route = to
    .split('?')[0]
    .split('#')[0]
    .replace(/^\/+|\/+$/g, '')
  const pagesDir = resolve(process.cwd(), 'src/app/pages')
  const candidates = route
    ? [resolve(pagesDir, `${route}.vue`), resolve(pagesDir, route, 'index.vue')]
    : [resolve(pagesDir, 'index.vue')]
  return candidates.some((file) => existsSync(file))
}

describe('AppFooter', () => {
  it('uses real page links and has no dead # hrefs', () => {
    const wrapper = mount(AppFooter, {
      global: { stubs: { NuxtLink: NuxtLinkStub } },
    })

    expect(wrapper.html()).not.toContain('href="#"')
    expect(wrapper.html()).not.toContain("href='#'")
    expect(wrapper.findAll('a[href="#"]')).toHaveLength(0)

    const links = wrapper.findAllComponents(NuxtLinkStub)
    expect(links.length).toBeGreaterThan(0)
    expect(wrapper.findAll('a')).toHaveLength(links.length)

    const byLabel = Object.fromEntries(
      links.map((link) => [link.text().replace(/\s+/g, ' ').trim(), link.props('to')])
    )

    expect(byLabel['About Us']).toBe('/about')
    expect(byLabel['Privacy Policy']).toBe('/privacy')
    expect(byLabel['Terms of Service']).toBe('/terms')
    expect(byLabel['Contact']).toBe('/contact')

    for (const link of links) {
      const to = link.props('to') as string
      expect(to).toBeTruthy()
      expect(pageFileExists(to)).toBe(true)
    }

    expect(wrapper.text()).toContain('All rights reserved')
  })
})
