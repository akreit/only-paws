import { LocationType } from '~/types'
import { distanceMeters } from '~/utils/geolocation-preference'

/** Saved place fields the matcher needs. `Location` satisfies this. */
export interface SearchablePlace {
  id: string
  name: string
  type: LocationType
  address: string
  description?: string | null
  latitude: number
  longitude: number
}

export interface ParsedMapQuery {
  raw: string
  categoryTypes: LocationType[]
  /** Tokens left after category phrases are removed (neighborhood / name words). */
  textTokens: string[]
  categoryLabel?: string
  areaText?: string
}

export interface MapSearchOrigin {
  lat: number
  lng: number
}

export interface RankedSearchResult<T extends SearchablePlace = SearchablePlace> {
  location: T
  score: number
  distanceMeters: number | null
}

const SCORE = {
  exactName: 500,
  namePrefix: 400,
  nameTokens: 300,
  // Full raw phrase (category word included) stays above a category+area hit.
  fuzzyName: 280,
  // Above nameTokens: an address holding the phrase in order ("12 Park Street") beats a
  // reordered token match elsewhere ("Street Park").
  fullAddress: 320,
  categoryArea: 200,
  // Category-only queries: other-type name lookalikes stay below real category places.
  otherNameExact: 180,
  otherNamePrefix: 160,
  otherNameTokens: 140,
  otherNameFuzzy: 120,
  weak: 100,
  otherAddress: 80,
  description: 40,
} as const

interface CategoryPhrase {
  tokens: string[]
  type: LocationType
}

// Longer phrases are tried first so "dog park" is not read as the category "park".
const CATEGORY_PHRASES: CategoryPhrase[] = [
  { tokens: ['walking', 'stretch'], type: LocationType.WALKING_STRETCH },
  { tokens: ['pet', 'boarding'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['dog', 'park'], type: LocationType.PARK },
  { tokens: ['pet', 'store'], type: LocationType.STORE },
  { tokens: ['veterinarian'], type: LocationType.VETERINARIAN },
  { tokens: ['veterinary'], type: LocationType.VETERINARIAN },
  { tokens: ['daycares'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['daycare'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['boarding'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['groomers'], type: LocationType.GROOMER },
  { tokens: ['grooming'], type: LocationType.GROOMER },
  { tokens: ['groomer'], type: LocationType.GROOMER },
  { tokens: ['trainers'], type: LocationType.TRAINING_CENTER },
  { tokens: ['training'], type: LocationType.TRAINING_CENTER },
  { tokens: ['trainer'], type: LocationType.TRAINING_CENTER },
  { tokens: ['restaurants'], type: LocationType.RESTAURANT },
  { tokens: ['restaurant'], type: LocationType.RESTAURANT },
  { tokens: ['walking'], type: LocationType.WALKING_STRETCH },
  { tokens: ['kennels'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['kennel'], type: LocationType.DAYCARE_BOARDING },
  { tokens: ['coffee'], type: LocationType.CAFE },
  { tokens: ['cafes'], type: LocationType.CAFE },
  { tokens: ['cafe'], type: LocationType.CAFE },
  { tokens: ['parks'], type: LocationType.PARK },
  { tokens: ['park'], type: LocationType.PARK },
  { tokens: ['clinics'], type: LocationType.VETERINARIAN },
  { tokens: ['clinic'], type: LocationType.VETERINARIAN },
  { tokens: ['vets'], type: LocationType.VETERINARIAN },
  { tokens: ['vet'], type: LocationType.VETERINARIAN },
  { tokens: ['trails'], type: LocationType.WALKING_STRETCH },
  { tokens: ['trail'], type: LocationType.WALKING_STRETCH },
  { tokens: ['walks'], type: LocationType.WALKING_STRETCH },
  { tokens: ['walk'], type: LocationType.WALKING_STRETCH },
  { tokens: ['stores'], type: LocationType.STORE },
  { tokens: ['store'], type: LocationType.STORE },
  { tokens: ['shops'], type: LocationType.STORE },
  { tokens: ['shop'], type: LocationType.STORE },
  { tokens: ['hotels'], type: LocationType.HOTEL },
  { tokens: ['hotel'], type: LocationType.HOTEL },
  { tokens: ['beaches'], type: LocationType.BEACH },
  { tokens: ['beach'], type: LocationType.BEACH },
  { tokens: ['pubs'], type: LocationType.BAR },
  { tokens: ['pub'], type: LocationType.BAR },
  { tokens: ['bars'], type: LocationType.BAR },
  { tokens: ['bar'], type: LocationType.BAR },
]

// Connector words in "cafes near Indiranagar" / "cafe in Indiranagar" are not part of the area.
const FILLER_WORDS = new Set(['in', 'near', 'nearby', 'around', 'at', 'the', 'of'])

const PHRASES = [...CATEGORY_PHRASES].sort((a, b) => b.tokens.length - a.tokens.length)

interface RawToken {
  raw: string
  norm: string
}

interface TokenMatch {
  matched: boolean
  fuzzy: boolean
}

const UNMATCHED: TokenMatch = { matched: false, fuzzy: false }

/** Lowercase, strip accents and punctuation, collapse whitespace. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function queryNorms(raw: string): string[] {
  return normalizeSearchText(raw).split(' ').filter(Boolean)
}

/** Split the normalized query so punctuation inside a token ("third-wave") becomes words. */
function splitTokens(raw: string): RawToken[] {
  const stripped = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const display = stripped.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  return queryNorms(raw).map((norm, index) => ({
    raw: display[index] ?? norm,
    norm,
  }))
}

function phraseAt(norms: string[], index: number): CategoryPhrase | null {
  for (const phrase of PHRASES) {
    const size = phrase.tokens.length
    if (index + size > norms.length) continue
    if (phrase.tokens.every((part, offset) => norms[index + offset] === part)) return phrase
  }
  return null
}

export function parseMapQuery(query: string): ParsedMapQuery {
  const raw = query.trim()
  const tokens = splitTokens(raw)
  const norms = tokens.map((token) => token.norm)
  const used = new Array<boolean>(tokens.length).fill(false)
  const categoryTypes: LocationType[] = []
  let categoryLabel: string | undefined

  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue
    const phrase = phraseAt(norms, i)
    if (!phrase) continue
    for (let j = 0; j < phrase.tokens.length; j++) used[i + j] = true
    if (!categoryTypes.includes(phrase.type)) categoryTypes.push(phrase.type)
    categoryLabel ??= tokens
      .slice(i, i + phrase.tokens.length)
      .map((token) => token.raw)
      .join(' ')
  }

  const remaining = tokens.filter(
    (token, index) => !used[index] && !(categoryTypes.length > 0 && FILLER_WORDS.has(token.norm))
  )
  return {
    raw,
    categoryTypes,
    textTokens: remaining.map((token) => token.norm),
    ...(categoryLabel ? { categoryLabel } : {}),
    ...(remaining.length ? { areaText: remaining.map((token) => token.raw).join(' ') } : {}),
  }
}

function fuzzyLimit(length: number): number {
  if (length <= 3) return 0
  if (length <= 6) return 1
  return 2
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  let prev = Array.from({ length: b.length + 1 }, (_, index) => index)
  const curr = new Array<number>(b.length + 1)
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i
    const code = a.charCodeAt(i - 1)
    for (let j = 1; j <= b.length; j++) {
      const cost = code === b.charCodeAt(j - 1) ? 0 : 1
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost)
    }
    prev = curr.slice()
  }
  return prev[b.length] ?? 0
}

function permutations(tokens: string[]): string[][] {
  if (tokens.length <= 1) return [tokens]
  const result: string[][] = []
  tokens.forEach((token, index) => {
    const rest = tokens.filter((_, restIndex) => restIndex !== index)
    for (const perm of permutations(rest)) result.push([token, ...perm])
  })
  return result
}

function joinVariants(tokens: string[]): string[] {
  if (tokens.length <= 1) return tokens
  if (tokens.length > 4) return [tokens.join(''), [...tokens].reverse().join('')]
  return permutations(tokens).map((variant) => variant.join(''))
}

/** Spacing-insensitive, order-independent containment of the query tokens in a field. */
function concatenationMatches(tokens: string[], compactField: string): boolean {
  return joinVariants(tokens).some((joined) => {
    if (joined.length < 4) return compactField === joined || compactField.startsWith(joined)
    return compactField.includes(joined)
  })
}

function tokenMatchesClean(token: string, fieldTokens: string[], compactField: string): boolean {
  if (
    fieldTokens.some(
      (fieldToken) => fieldToken === token || (token.length >= 2 && fieldToken.startsWith(token))
    )
  ) {
    return true
  }
  if (token.length >= 4 && fieldTokens.some((fieldToken) => fieldToken.includes(token))) return true
  if (token.length >= 4 && compactField.includes(token)) return true
  return false
}

function tokenMatchesFuzzy(token: string, fieldTokens: string[], compactField: string): boolean {
  const limit = fuzzyLimit(token.length)
  if (limit === 0) return false
  const candidates = compactField.length >= 4 ? [...fieldTokens, compactField] : fieldTokens
  return candidates.some((candidate) => {
    if (Math.abs(candidate.length - token.length) > limit) return false
    return levenshtein(token, candidate) <= limit
  })
}

function matchTokens(tokens: string[], field: string): TokenMatch {
  if (!tokens.length) return { matched: true, fuzzy: false }
  const normalized = normalizeSearchText(field)
  if (!normalized) return UNMATCHED

  const fieldTokens = normalized.split(' ').filter(Boolean)
  const compactField = fieldTokens.join('')
  if (concatenationMatches(tokens, compactField)) return { matched: true, fuzzy: false }

  let fuzzy = false
  for (const token of tokens) {
    if (tokenMatchesClean(token, fieldTokens, compactField)) continue
    if (tokenMatchesFuzzy(token, fieldTokens, compactField)) {
      fuzzy = true
      continue
    }
    return UNMATCHED
  }
  return { matched: true, fuzzy }
}

type TextQuality = 'exact' | 'prefix' | 'tokens' | 'fuzzy'

interface TextHit {
  via: 'name' | 'address'
  quality: TextQuality
}

/** How strongly every query token matches the name, else the address. */
function classifyText(place: SearchablePlace, tokens: string[]): TextHit | null {
  if (!tokens.length) return null
  const nameMatch = matchTokens(tokens, place.name)
  if (nameMatch.matched) {
    const normName = normalizeSearchText(place.name)
    const normQuery = tokens.join(' ')
    const compactName = normName.replace(/ /g, '')
    const compactQuery = normQuery.replace(/ /g, '')
    if (normQuery && (normName === normQuery || compactName === compactQuery)) {
      return { via: 'name', quality: 'exact' }
    }
    if (
      normQuery &&
      (normName.startsWith(`${normQuery} `) ||
        normName.startsWith(normQuery) ||
        compactName.startsWith(compactQuery))
    ) {
      return { via: 'name', quality: 'prefix' }
    }
    return { via: 'name', quality: nameMatch.fuzzy ? 'fuzzy' : 'tokens' }
  }

  const addressMatch = matchTokens(tokens, place.address)
  if (!addressMatch.matched) return null
  return { via: 'address', quality: addressMatch.fuzzy ? 'fuzzy' : 'tokens' }
}

function nonCategoryScore(hit: TextHit): number {
  if (hit.via === 'address' || hit.quality === 'fuzzy') return SCORE.weak
  if (hit.quality === 'exact') return SCORE.exactName
  if (hit.quality === 'prefix') return SCORE.namePrefix
  return SCORE.nameTokens
}

/** Full raw phrase, category word included. Always above a category+area hit. */
function fullPhraseScore(hit: TextHit): number {
  if (hit.via === 'address') return SCORE.fullAddress
  if (hit.quality === 'exact') return SCORE.exactName
  if (hit.quality === 'prefix') return SCORE.namePrefix
  if (hit.quality === 'tokens') return SCORE.nameTokens
  return SCORE.fuzzyName
}

/** Other-type hits on a category-only query. Always below real places of that type. */
function belowCategoryScore(hit: TextHit): number {
  if (hit.via === 'address') return SCORE.otherAddress
  if (hit.quality === 'exact') return SCORE.otherNameExact
  if (hit.quality === 'prefix') return SCORE.otherNamePrefix
  if (hit.quality === 'tokens') return SCORE.otherNameTokens
  return SCORE.otherNameFuzzy
}

function matchesCategory(place: SearchablePlace, parsed: ParsedMapQuery): boolean {
  if (!parsed.categoryTypes.includes(place.type)) return false
  if (!parsed.textTokens.length) return true
  return classifyText(place, parsed.textTokens) != null
}

/**
 * A place hits if the raw query tokens match its name or address, or if its type is
 * the queried category and the leftover (non-category) tokens match. Category words
 * inside a street or place name stay part of the text match ("Park Street").
 *
 * When the query is category-only, places of that type rank above other-type name
 * lookalikes ("bar" must not lose to "Barbeque Nation"). When leftover tokens remain,
 * a full raw-phrase match ranks by text strength and category+area hits follow.
 */
function scorePlace(place: SearchablePlace, parsed: ParsedMapQuery): number | null {
  const rawTokens = queryNorms(parsed.raw)
  const hasCategory = parsed.categoryTypes.length > 0
  const rawHit = classifyText(place, rawTokens)
  const inCategory = hasCategory && matchesCategory(place, parsed)
  const descriptionHit =
    !hasCategory && rawTokens.length
      ? matchTokens(rawTokens, place.description ?? '').matched
      : false

  if (!rawHit && !inCategory && !descriptionHit) return null
  if (!hasCategory) return rawHit ? nonCategoryScore(rawHit) : SCORE.description

  if (!parsed.textTokens.length) {
    if (inCategory) return SCORE.categoryArea
    return rawHit ? belowCategoryScore(rawHit) : null
  }

  if (rawHit) return fullPhraseScore(rawHit)
  return inCategory ? SCORE.categoryArea : null
}

function compareDistance(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return a - b
}

export function rankSavedPlaces<T extends SearchablePlace>(
  places: readonly T[],
  query: string,
  origin: MapSearchOrigin | null = null
): RankedSearchResult<T>[] {
  const parsed = parseMapQuery(query)
  if (!parsed.categoryTypes.length && !parsed.textTokens.length) return []

  const ranked: RankedSearchResult<T>[] = []
  for (const location of places) {
    const score = scorePlace(location, parsed)
    if (score == null) continue
    ranked.push({
      location,
      score,
      distanceMeters: origin
        ? distanceMeters(origin, { lat: location.latitude, lng: location.longitude })
        : null,
    })
  }

  ranked.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score
    const byDistance = compareDistance(a.distanceMeters, b.distanceMeters)
    if (byDistance !== 0) return byDistance
    return (
      a.location.name.localeCompare(b.location.name) || a.location.id.localeCompare(b.location.id)
    )
  })
  return ranked
}

function broaderSuggestions(parsed: ParsedMapQuery): string[] {
  const suggestions: string[] = []
  const add = (value?: string) => {
    const trimmed = value?.trim()
    if (!trimmed) return
    if (trimmed.toLowerCase() === parsed.raw.toLowerCase()) return
    if (suggestions.some((item) => item.toLowerCase() === trimmed.toLowerCase())) return
    suggestions.push(trimmed)
  }

  if (parsed.categoryLabel && parsed.areaText) {
    add(parsed.categoryLabel)
    add(parsed.areaText)
    return suggestions
  }

  // Category-only ("dog park") or a single word: no broader term to offer, use the generic hint.
  if (parsed.categoryTypes.length && !parsed.areaText) return suggestions

  const words = (parsed.areaText ?? parsed.raw).split(/\s+/).filter(Boolean)
  const candidates = words.filter((word) => !FILLER_WORDS.has(normalizeSearchText(word)))
  if (words.length >= 2 && candidates[0]) add(candidates[0])
  return suggestions
}

/** Compact empty-state copy. Never suggests the query unchanged. */
export function buildNoResultsMessage(query: string): string {
  const parsed = parseMapQuery(query)
  const suggestions = broaderSuggestions(parsed)
  if (suggestions.length >= 2) {
    return `No matches for '${parsed.raw}'. Try searching '${suggestions[0]}' or '${suggestions[1]}'.`
  }
  if (suggestions.length === 1) {
    return `No matches for '${parsed.raw}'. Try searching '${suggestions[0]}'.`
  }
  return `No matches for '${parsed.raw}'. Try a shorter or different term.`
}
