import { describe, expect, it } from 'vitest'
import { LocationType } from '~/types'
import {
  buildNoResultsMessage,
  parseMapQuery,
  rankSavedPlaces,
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

describe('rankSavedPlaces', () => {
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

    expect(rankSavedPlaces([named], 'Indira Nagar').map((r) => r.location.id)).toEqual(['named'])
    expect(rankSavedPlaces([addressed], 'Indira Nagar').map((r) => r.location.id)).toEqual(['addr'])
    expect(rankSavedPlaces([named], 'nagar indira').map((r) => r.location.id)).toEqual(['named'])
    expect(rankSavedPlaces([named], 'indi').map((r) => r.location.id)).toEqual(['named'])
    expect(rankSavedPlaces([named], 'Indiranagr').map((r) => r.location.id)).toEqual(['named'])

    const cubbon = place({ id: 'cubbon', name: 'Cubbon Park', type: LocationType.OTHER })
    expect(rankSavedPlaces([cubbon], 'Cubon park').map((r) => r.location.id)).toEqual(['cubbon'])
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
      rankSavedPlaces([park, elsewhere, cafe, namedCafe], 'cafe Indira Nagar').map(
        (r) => r.location.id
      )
    ).toEqual(['indi'])

    expect(rankSavedPlaces([namedCafe], 'cafe noir').map((r) => r.location.id)).toEqual(['noir'])
  })

  it('ignores connector words between a category and an area', () => {
    const park = place({
      id: 'park',
      name: 'Local Park',
      type: LocationType.PARK,
      address: 'Indiranagar',
    })
    expect(
      rankSavedPlaces([park, indiranagar], 'cafes near Indira Nagar').map((r) => r.location.id)
    ).toEqual(['indi'])
  })

  it('maps category-only queries to that type', () => {
    const parks = place({ id: 'p', name: 'Cubbon', type: LocationType.PARK })
    const vet = place({ id: 'v', name: 'City Vet', type: LocationType.VETERINARIAN })
    const boarding = place({ id: 'b', name: 'Home Stay', type: LocationType.DAYCARE_BOARDING })
    const walk = place({ id: 'w', name: 'Lake Path', type: LocationType.WALKING_STRETCH })
    const cafe = place({ id: 'c', name: 'Matte', type: LocationType.CAFE })
    const all = [cafe, parks, vet, boarding, walk]

    expect(rankSavedPlaces(all, 'park').map((r) => r.location.id)).toEqual(['p'])
    expect(rankSavedPlaces(all, 'vet').map((r) => r.location.id)).toEqual(['v'])
    expect(rankSavedPlaces(all, 'boarding').map((r) => r.location.id)).toEqual(['b'])
    expect(rankSavedPlaces(all, 'daycare').map((r) => r.location.id)).toEqual(['b'])
    expect(rankSavedPlaces(all, 'walking').map((r) => r.location.id)).toEqual(['w'])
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
      rankSavedPlaces([addressOnly, prefix, exact], 'Third Wave', origin).map((r) => r.location.id)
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

    const ranked = rankSavedPlaces([far, near], 'park', origin)
    expect(ranked.map((r) => r.location.id)).toEqual(['near', 'far'])
    expect(ranked[0]!.distanceMeters).toBeLessThan(ranked[1]!.distanceMeters!)
    expect(ranked[0]!.score).toBe(ranked[1]!.score)
  })

  it('keeps a category word inside an address and ranks that place above leftover-token category hits', () => {
    const cafe = place({
      id: 'cafe',
      name: 'Daily Grind',
      type: LocationType.CAFE,
      address: '12 Park Street',
    })
    const streetParks = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id, index) =>
      place({
        id,
        name: `Green ${id}`,
        type: LocationType.PARK,
        address: `${index + 1} Street`,
      })
    )

    const ranked = rankSavedPlaces([...streetParks, cafe], 'Park Street')
    expect(ranked[0]?.location.id).toBe('cafe')
    expect(ranked.slice(1).map((result) => result.location.id)).toEqual([
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
    ])
  })

  it('ranks an address phrase match above a reordered name match of the category type', () => {
    const cafe = place({
      id: 'cafe',
      name: 'Daily Grind',
      type: LocationType.CAFE,
      address: '12 Park Street',
    })
    const reordered = ['r1', 'r2', 'r3', 'r4', 'r5'].map((id) =>
      place({ id, name: `Street Park ${id}`, type: LocationType.PARK, address: 'Lake Road' })
    )

    const ranked = rankSavedPlaces([...reordered, cafe], 'Park Street').map((r) => r.location.id)
    expect(ranked[0]).toBe('cafe')
  })

  it('ranks category places above other-type name prefix and fuzzy matches', () => {
    const bars = ['b1', 'b2', 'b3', 'b4', 'b5'].map((id, index) =>
      place({ id, name: `Taproom ${index}`, type: LocationType.BAR, address: 'MG Road' })
    )
    const barbeque = place({
      id: 'bbq',
      name: 'Barbeque Nation',
      type: LocationType.RESTAURANT,
      address: 'Koramangala',
    })
    const bark = place({
      id: 'bark',
      name: 'Bark Park',
      type: LocationType.PARK,
      address: 'Whitefield',
    })
    const barRanked = rankSavedPlaces([barbeque, bark, ...bars], 'bar').map((r) => r.location.id)
    expect(barRanked.slice(0, 5)).toEqual(['b1', 'b2', 'b3', 'b4', 'b5'])
    expect(barRanked.indexOf('bbq')).toBeGreaterThan(4)
    expect(barRanked.indexOf('bark')).toBeGreaterThan(4)

    const parks = ['p1', 'p2'].map((id) =>
      place({ id, name: `Green ${id}`, type: LocationType.PARK, address: 'Lake Road' })
    )
    const parking = place({
      id: 'parking',
      name: 'Parking Cafe',
      type: LocationType.CAFE,
      address: 'Mall Road',
    })
    const parkRanked = rankSavedPlaces([parking, ...parks], 'park').map((r) => r.location.id)
    expect(parkRanked.slice(0, 2)).toEqual(['p1', 'p2'])
    expect(parkRanked.indexOf('parking')).toBeGreaterThan(1)

    const hotels = ['h1', 'h2'].map((id) =>
      place({ id, name: `Stay ${id}`, type: LocationType.HOTEL, address: 'Center' })
    )
    const hostel = place({
      id: 'hostel',
      name: 'Hostel World',
      type: LocationType.OTHER,
      address: 'Center',
    })
    const hotelRanked = rankSavedPlaces([hostel, ...hotels], 'hotel').map((r) => r.location.id)
    expect(hotelRanked.slice(0, 2)).toEqual(['h1', 'h2'])
    expect(hotelRanked.indexOf('hostel')).toBeGreaterThan(1)
  })

  it('splits punctuation inside a token so hyphenated queries match spaced names', () => {
    const coffee = place({
      id: 'wave',
      name: 'Third Wave Coffee',
      type: LocationType.CAFE,
      address: 'Indiranagar',
    })
    expect(parseMapQuery('third-wave').textTokens).toEqual(['third', 'wave'])
    expect(rankSavedPlaces([coffee], 'third-wave').map((r) => r.location.id)).toEqual(['wave'])
  })

  it('maps plural category words onto that type', () => {
    const cases: Array<[string, LocationType]> = [
      ['bars', LocationType.BAR],
      ['beaches', LocationType.BEACH],
      ['hotels', LocationType.HOTEL],
      ['groomers', LocationType.GROOMER],
      ['restaurants', LocationType.RESTAURANT],
      ['stores', LocationType.STORE],
      ['shops', LocationType.STORE],
      ['trainers', LocationType.TRAINING_CENTER],
      ['clinics', LocationType.VETERINARIAN],
      ['vets', LocationType.VETERINARIAN],
      ['walks', LocationType.WALKING_STRETCH],
      ['trails', LocationType.WALKING_STRETCH],
      ['kennels', LocationType.DAYCARE_BOARDING],
      ['daycares', LocationType.DAYCARE_BOARDING],
      ['cafes', LocationType.CAFE],
      ['parks', LocationType.PARK],
    ]

    for (const [query, type] of cases) {
      expect(parseMapQuery(query).categoryTypes, query).toEqual([type])
      const match = place({ id: 'match', name: 'Plain Name', type, address: 'Elsewhere' })
      const other = place({
        id: 'other',
        name: 'Other Place',
        type: LocationType.OTHER,
        address: 'Nowhere',
      })
      expect(
        rankSavedPlaces([other, match], query).map((r) => r.location.id),
        query
      ).toEqual(['match'])
    }
  })
})

describe('buildNoResultsMessage', () => {
  it('suggests the category and area for a combined query', () => {
    expect(buildNoResultsMessage('cafe Indira Nagar')).toBe(
      "No matches for 'cafe Indira Nagar'. Try searching 'cafe' or 'Indira Nagar'."
    )
  })

  it('suggests a broader term for a plain query, and never the query itself', () => {
    expect(buildNoResultsMessage('hello world')).toBe(
      "No matches for 'hello world'. Try searching 'hello'."
    )
    expect(buildNoResultsMessage('Indiranagar')).toBe(
      "No matches for 'Indiranagar'. Try a shorter or different term."
    )
    expect(buildNoResultsMessage('dog park')).toBe(
      "No matches for 'dog park'. Try a shorter or different term."
    )
    const short = buildNoResultsMessage('ab')
    expect(short).toBe("No matches for 'ab'. Try a shorter or different term.")
    expect(short).not.toContain("Try searching 'ab'")
  })

  it('drops filler words from the suggestion', () => {
    expect(buildNoResultsMessage('in Indiranagar')).toBe(
      "No matches for 'in Indiranagar'. Try searching 'Indiranagar'."
    )
    expect(buildNoResultsMessage('near the cubbon')).toBe(
      "No matches for 'near the cubbon'. Try searching 'cubbon'."
    )
  })
})
