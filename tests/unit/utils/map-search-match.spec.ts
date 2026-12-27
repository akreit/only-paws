import { describe, expect, it } from 'vitest'
import { LocationType } from '~/types'
import {
  buildEmptySearchMessage,
  parseMapQuery,
  rankMapSearch,
  type SearchablePlace,
} from '~/utils/map-search-match'
import { createMockLocation } from '../../fixtures/factories'

function place(
  overrides: Partial<SearchablePlace> & Pick<SearchablePlace, 'id' | 'name'>
): SearchablePlace {
  return createMockLocation({
    type: LocationType.PARK,
    address: 'Somewhere else',
    description: '',
    latitude: 0,
    longitude: 0,
    ...overrides,
  })
}

describe('parseMapQuery', () => {
  it('maps category terms onto location types', () => {
    expect(parseMapQuery('park').categoryTypes).toEqual([LocationType.PARK])
    expect(parseMapQuery('vet').categoryTypes).toEqual([LocationType.VETERINARIAN])
    expect(parseMapQuery('boarding').categoryTypes).toEqual([LocationType.DAYCARE_BOARDING])
    expect(parseMapQuery('daycare').categoryTypes).toEqual([LocationType.DAYCARE_BOARDING])
    expect(parseMapQuery('walking').categoryTypes).toEqual([LocationType.WALKING_STRETCH])
  })

  it('recognizes multi-word categories and keeps the area as typed', () => {
    expect(parseMapQuery('cafe Indira Nagar')).toMatchObject({
      categoryTypes: [LocationType.CAFE],
      textTokens: ['indira', 'nagar'],
      categoryLabel: 'cafe',
      areaText: 'Indira Nagar',
    })
    expect(parseMapQuery('dog park Indiranagar').categoryTypes).toEqual([LocationType.PARK])
    expect(parseMapQuery('walking stretch cubbon').categoryTypes).toEqual([
      LocationType.WALKING_STRETCH,
    ])
    expect(parseMapQuery('café Indira Nagar').categoryTypes).toEqual([LocationType.CAFE])
    expect(parseMapQuery('cafes near Indiranagar')).toMatchObject({
      categoryTypes: [LocationType.CAFE],
      textTokens: ['indiranagar'],
      areaText: 'Indiranagar',
    })
  })
})

describe('rankMapSearch', () => {
  const indiranagar = place({
    id: 'indi',
    name: 'Third Wave',
    type: LocationType.CAFE,
    address: '100 Feet Road, Indiranagar',
    latitude: 12.97,
    longitude: 77.64,
  })

  it('matches spacing, token order, partial tokens, and minor typos', () => {
    const named = place({ id: 'named', name: 'Indiranagar', address: 'Bengaluru' })
    const addressed = place({ id: 'addr', name: 'Blue Tokai', address: 'Indiranagar, Bengaluru' })

    expect(rankMapSearch([named], 'Indira Nagar').map((r) => r.location.id)).toEqual(['named'])
    expect(rankMapSearch([addressed], 'Indira Nagar').map((r) => r.location.id)).toEqual(['addr'])
    expect(rankMapSearch([named], 'nagar indira').map((r) => r.location.id)).toEqual(['named'])
    expect(rankMapSearch([named], 'indi').map((r) => r.location.id)).toEqual(['named'])
    expect(rankMapSearch([named], 'Indiranagr').map((r) => r.location.id)).toEqual(['named'])

    const cubbon = place({ id: 'cubbon', name: 'Cubbon Park', type: LocationType.OTHER })
    expect(rankMapSearch([cubbon], 'Cubon park').map((r) => r.location.id)).toEqual(['cubbon'])
  })

  it('resolves category + neighborhood and excludes other types there', () => {
    const cafe = indiranagar
    const park = place({
      id: 'park',
      name: 'Local Park',
      type: LocationType.PARK,
      address: 'Indiranagar',
    })
    const elsewhere = place({
      id: 'else',
      name: 'Third Wave Koramangala',
      type: LocationType.CAFE,
      address: 'Koramangala',
    })
    const namedCafe = place({
      id: 'noir',
      name: 'Cafe Noir',
      type: LocationType.RESTAURANT,
      address: 'MG Road',
    })

    expect(
      rankMapSearch([park, elsewhere, cafe, namedCafe], 'cafe Indira Nagar').map(
        (r) => r.location.id
      )
    ).toEqual(['indi'])

    expect(rankMapSearch([namedCafe], 'cafe noir').map((r) => r.location.id)).toEqual(['noir'])
  })

  it('ignores connector words between a category and an area', () => {
    const park = place({
      id: 'park',
      name: 'Local Park',
      type: LocationType.PARK,
      address: 'Indiranagar',
    })
    expect(
      rankMapSearch([park, indiranagar], 'cafes near Indira Nagar').map((r) => r.location.id)
    ).toEqual(['indi'])
  })

  it('maps category-only queries to that type', () => {
    const parks = place({ id: 'p', name: 'Cubbon', type: LocationType.PARK })
    const vet = place({ id: 'v', name: 'City Vet', type: LocationType.VETERINARIAN })
    const boarding = place({ id: 'b', name: 'Home Stay', type: LocationType.DAYCARE_BOARDING })
    const walk = place({ id: 'w', name: 'Lake Path', type: LocationType.WALKING_STRETCH })
    const cafe = place({ id: 'c', name: 'Matte', type: LocationType.CAFE })
    const all = [cafe, parks, vet, boarding, walk]

    expect(rankMapSearch(all, 'park').map((r) => r.location.id)).toEqual(['p'])
    expect(rankMapSearch(all, 'vet').map((r) => r.location.id)).toEqual(['v'])
    expect(rankMapSearch(all, 'boarding').map((r) => r.location.id)).toEqual(['b'])
    expect(rankMapSearch(all, 'daycare').map((r) => r.location.id)).toEqual(['b'])
    expect(rankMapSearch(all, 'walking').map((r) => r.location.id)).toEqual(['w'])
  })

  it('ranks exact and name matches ahead of address-only matches', () => {
    const origin = { lat: 0, lng: 0 }
    const exact = place({
      id: 'exact',
      name: 'Third Wave',
      address: 'Far away',
      latitude: 10,
      longitude: 10,
    })
    const prefix = place({
      id: 'prefix',
      name: 'Third Wave Coffee',
      address: 'Also far',
      latitude: 9,
      longitude: 9,
    })
    const addressOnly = place({
      id: 'address',
      name: 'Random Spot',
      address: 'Third Wave Road',
      latitude: 0,
      longitude: 0,
    })

    expect(
      rankMapSearch([addressOnly, prefix, exact], 'Third Wave', origin).map((r) => r.location.id)
    ).toEqual(['exact', 'prefix', 'address'])
  })

  it('orders equal relevance by distance, then name', () => {
    const origin = { lat: 0, lng: 0 }
    const far = place({
      id: 'far',
      name: 'Alpha Park',
      type: LocationType.PARK,
      latitude: 0,
      longitude: 1,
    })
    const near = place({
      id: 'near',
      name: 'Zeta Park',
      type: LocationType.PARK,
      latitude: 0,
      longitude: 0.01,
    })

    const ranked = rankMapSearch([far, near], 'park', origin)
    expect(ranked.map((r) => r.location.id)).toEqual(['near', 'far'])
    expect(ranked[0]!.distanceMeters).toBeLessThan(ranked[1]!.distanceMeters!)
    expect(ranked[0]!.score).toBe(ranked[1]!.score)
  })
})

describe('buildEmptySearchMessage', () => {
  it('suggests the category and area for a combined query', () => {
    expect(buildEmptySearchMessage('cafe Indira Nagar')).toBe(
      "No matches for 'cafe Indira Nagar'. Try searching 'cafe' or 'Indira Nagar'."
    )
  })

  it('suggests a broader term for a plain query, and never the query itself', () => {
    expect(buildEmptySearchMessage('hello world')).toBe(
      "No matches for 'hello world'. Try searching 'hello'."
    )
    expect(buildEmptySearchMessage('Indiranagar')).toBe(
      "No matches for 'Indiranagar'. Try a shorter or different term."
    )
    expect(buildEmptySearchMessage('dog park')).toBe(
      "No matches for 'dog park'. Try a shorter or different term."
    )
    const short = buildEmptySearchMessage('ab')
    expect(short).toBe("No matches for 'ab'. Try a shorter or different term.")
    expect(short).not.toContain("Try searching 'ab'")
  })
})
