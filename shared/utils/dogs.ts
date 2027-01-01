// Dog profiles (#76): validation, labels and compatibility badges shared by the app and Nitro.

export const MAX_DOGS_PER_OWNER = 5
export const MAX_DOG_NAME_LENGTH = 60
export const MAX_DOG_BREED_LENGTH = 100
export const MIN_DOG_BIRTH_YEAR = 1995

export const DOG_SEXES = ['MALE', 'FEMALE'] as const
export const DOG_SIZES = ['SMALL', 'MEDIUM', 'LARGE'] as const
export const DOG_SEX_PREFERENCES = ['MALES', 'FEMALES', 'BOTH', 'NOT_SURE'] as const
export const DOG_SIZE_PREFERENCES = ['SMALL', 'BIG', 'BOTH', 'NOT_SURE'] as const
export const DOG_PLAY_STYLES = ['GENTLE', 'ROUGH_WRESTLY', 'MIXED', 'NOT_SURE'] as const
export const DOG_MEETING_STYLES = [
  'EASYGOING',
  'NEEDS_SLOW_INTRO',
  'REACTIVE_ON_LEASH',
  'NOT_SURE',
] as const

export type DogSex = (typeof DOG_SEXES)[number]
export type DogSize = (typeof DOG_SIZES)[number]
export type DogSexPreference = (typeof DOG_SEX_PREFERENCES)[number]
export type DogSizePreference = (typeof DOG_SIZE_PREFERENCES)[number]
export type DogPlayStyle = (typeof DOG_PLAY_STYLES)[number]
export type DogMeetingStyle = (typeof DOG_MEETING_STYLES)[number]

export const NOT_SURE = 'NOT_SURE' as const

/** The four optional compatibility facts, each defaulting to "Not sure". */
export interface DogCompatibilityFacts {
  getsAlongWith: DogSexPreference
  fineWithSizes: DogSizePreference
  playStyle: DogPlayStyle
  meetingNewDogs: DogMeetingStyle
}

export type DogFactField = keyof DogCompatibilityFacts

/** Editable dog fields (the photo is validated separately, on the server). */
export interface DogFields extends DogCompatibilityFacts {
  name: string
  breed: string | null
  sex: DogSex | null
  size: DogSize | null
  birthYear: number | null
}

export const DEFAULT_DOG_FACTS: DogCompatibilityFacts = {
  getsAlongWith: NOT_SURE,
  fineWithSizes: NOT_SURE,
  playStyle: NOT_SURE,
  meetingNewDogs: NOT_SURE,
}

export const DOG_SEX_LABELS: Record<DogSex, string> = { MALE: 'Male', FEMALE: 'Female' }
export const DOG_SEX_SHORT_LABELS: Record<DogSex, string> = { MALE: 'M', FEMALE: 'F' }
export const DOG_SIZE_LABELS: Record<DogSize, string> = {
  SMALL: 'Small',
  MEDIUM: 'Medium',
  LARGE: 'Large',
}

interface DogFactConfig<F extends DogFactField = DogFactField> {
  field: F
  label: string
  options: readonly { value: DogCompatibilityFacts[F]; label: string }[]
}

/** Chip rows for the add/edit form, in display order. */
export const DOG_FACTS: readonly DogFactConfig[] = [
  {
    field: 'getsAlongWith',
    label: 'Gets along with',
    options: [
      { value: 'MALES', label: 'Males' },
      { value: 'FEMALES', label: 'Females' },
      { value: 'BOTH', label: 'Both' },
      { value: 'NOT_SURE', label: 'Not sure' },
    ],
  },
  {
    field: 'fineWithSizes',
    label: 'Fine with',
    options: [
      { value: 'SMALL', label: 'Small dogs' },
      { value: 'BIG', label: 'Big dogs' },
      { value: 'BOTH', label: 'Both' },
      { value: 'NOT_SURE', label: 'Not sure' },
    ],
  },
  {
    field: 'playStyle',
    label: 'Play style',
    options: [
      { value: 'GENTLE', label: 'Gentle' },
      { value: 'ROUGH_WRESTLY', label: 'Rough & wrestly' },
      { value: 'MIXED', label: 'Mixed' },
      { value: 'NOT_SURE', label: 'Not sure' },
    ],
  },
  {
    field: 'meetingNewDogs',
    label: 'Meeting new dogs',
    options: [
      { value: 'EASYGOING', label: 'Easygoing' },
      { value: 'NEEDS_SLOW_INTRO', label: 'Needs a slow intro' },
      { value: 'REACTIVE_ON_LEASH', label: 'Reactive on leash' },
      { value: 'NOT_SURE', label: 'Not sure' },
    ],
  },
]

const FACT_VALUES: Record<DogFactField, readonly string[]> = {
  getsAlongWith: DOG_SEX_PREFERENCES,
  fineWithSizes: DOG_SIZE_PREFERENCES,
  playStyle: DOG_PLAY_STYLES,
  meetingNewDogs: DOG_MEETING_STYLES,
}

// ---------------------------------------------------------------------------
// Validation (shared by the add/edit form and the API)
// ---------------------------------------------------------------------------

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const length = (value: string) => Array.from(value).length

export function validateDogName(input: unknown): Result<string> {
  if (typeof input !== 'string' || !input.trim()) {
    return { ok: false, error: "Your dog's name is required" }
  }
  const name = input.trim()
  if (length(name) > MAX_DOG_NAME_LENGTH) {
    return { ok: false, error: `Name must be at most ${MAX_DOG_NAME_LENGTH} characters` }
  }
  return { ok: true, value: name }
}

export function validateDogBreed(input: unknown): Result<string | null> {
  if (input === undefined || input === null) return { ok: true, value: null }
  if (typeof input !== 'string') return { ok: false, error: 'Breed must be text' }
  const breed = input.trim()
  if (length(breed) > MAX_DOG_BREED_LENGTH) {
    return { ok: false, error: `Breed must be at most ${MAX_DOG_BREED_LENGTH} characters` }
  }
  return { ok: true, value: breed || null }
}

function validateOptionalEnum<T extends string>(
  input: unknown,
  values: readonly T[],
  label: string
): Result<T | null> {
  if (input === undefined || input === null || input === '') return { ok: true, value: null }
  if (typeof input === 'string' && (values as readonly string[]).includes(input)) {
    return { ok: true, value: input as T }
  }
  return { ok: false, error: `${label} must be one of: ${values.join(', ')}` }
}

export function validateDogSex(input: unknown): Result<DogSex | null> {
  return validateOptionalEnum(input, DOG_SEXES, 'Sex')
}

export function validateDogSize(input: unknown): Result<DogSize | null> {
  return validateOptionalEnum(input, DOG_SIZES, 'Size')
}

export function validateDogBirthYear(
  input: unknown,
  now: Date = new Date()
): Result<number | null> {
  if (input === undefined || input === null || input === '') return { ok: true, value: null }
  const maxYear = now.getFullYear()
  if (
    typeof input !== 'number' ||
    !Number.isInteger(input) ||
    input < MIN_DOG_BIRTH_YEAR ||
    input > maxYear
  ) {
    return {
      ok: false,
      error: `Birth year must be a year between ${MIN_DOG_BIRTH_YEAR} and ${maxYear}`,
    }
  }
  return { ok: true, value: input }
}

/** A missing or null fact means "Not sure". */
export function validateDogFact<F extends DogFactField>(
  field: F,
  input: unknown
): Result<DogCompatibilityFacts[F]> {
  if (input === undefined || input === null) {
    return { ok: true, value: NOT_SURE as DogCompatibilityFacts[F] }
  }
  if (typeof input === 'string' && FACT_VALUES[field].includes(input)) {
    return { ok: true, value: input as DogCompatibilityFacts[F] }
  }
  return { ok: false, error: `${field} must be one of: ${FACT_VALUES[field].join(', ')}` }
}

export interface DogFieldError {
  field: keyof DogFields | 'body'
  message: string
}

export type DogValidationResult<T> = { ok: true; value: T } | { ok: false; errors: DogFieldError[] }

export function validateDogInput(
  input: unknown,
  options?: { partial?: false; now?: Date }
): DogValidationResult<DogFields>
export function validateDogInput(
  input: unknown,
  options: { partial: true; now?: Date }
): DogValidationResult<Partial<DogFields>>
/**
 * Validates a create body (name required, facts default to "Not sure") or, with
 * `partial`, an edit body where only the fields present are checked and returned.
 * Unknown fields (ownerId, photoUrl, …) are ignored.
 */
export function validateDogInput(
  input: unknown,
  { partial = false, now = new Date() }: { partial?: boolean; now?: Date } = {}
): DogValidationResult<Partial<DogFields>> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, errors: [{ field: 'body', message: 'Body must be an object' }] }
  }
  const body = input as Record<string, unknown>
  const has = (field: string) => !partial || body[field] !== undefined
  const data: Partial<DogFields> = {}
  const errors: DogFieldError[] = []

  function apply<K extends keyof DogFields>(field: K, result: Result<DogFields[K]>) {
    if (result.ok) data[field] = result.value
    else errors.push({ field, message: result.error })
  }

  if (has('name')) apply('name', validateDogName(body.name))
  if (has('breed')) apply('breed', validateDogBreed(body.breed))
  if (has('sex')) apply('sex', validateDogSex(body.sex))
  if (has('size')) apply('size', validateDogSize(body.size))
  if (has('birthYear')) apply('birthYear', validateDogBirthYear(body.birthYear, now))
  for (const { field } of DOG_FACTS) {
    if (has(field)) apply(field, validateDogFact(field, body[field]))
  }

  return errors.length ? { ok: false, errors } : { ok: true, value: data }
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export interface DogCompatibilityBadge {
  key: string
  label: string
  /** Facts that prevent bad meetups: shown first, in a warning style */
  caution: boolean
}

const MEETING_BADGES: Record<Exclude<DogMeetingStyle, 'NOT_SURE'>, string> = {
  REACTIVE_ON_LEASH: 'Reactive on leash',
  NEEDS_SLOW_INTRO: 'Needs slow intro',
  EASYGOING: 'Easygoing',
}
const SEX_PREFERENCE_BADGES: Record<Exclude<DogSexPreference, 'NOT_SURE'>, string> = {
  MALES: 'Good with males',
  FEMALES: 'Good with females',
  BOTH: 'Good with both',
}
const PLAY_STYLE_BADGES: Record<Exclude<DogPlayStyle, 'NOT_SURE'>, string> = {
  GENTLE: 'Gentle',
  ROUGH_WRESTLY: 'Rough & wrestly',
  MIXED: 'Mixed play',
}
const SIZE_PREFERENCE_BADGES: Record<Exclude<DogSizePreference, 'NOT_SURE'>, string> = {
  SMALL: 'Fine with small dogs',
  BIG: 'Fine with big dogs',
  BOTH: 'Fine with all sizes',
}
const CAUTION_MEETING_STYLES: readonly DogMeetingStyle[] = ['REACTIVE_ON_LEASH', 'NEEDS_SLOW_INTRO']

/**
 * Short badges for a dog's compatibility facts. Caution facts ("Reactive on leash",
 * "Needs slow intro") come first; "Not sure" values are left out.
 */
export function getDogCompatibilityBadges(
  dog: Partial<DogCompatibilityFacts> | null | undefined
): DogCompatibilityBadge[] {
  if (!dog) return []
  const badges: DogCompatibilityBadge[] = []
  const add = (field: DogFactField, value: string | undefined, labels: Record<string, string>) => {
    const label = value ? labels[value] : undefined
    if (!label) return
    badges.push({
      key: `${field}-${value}`,
      label,
      caution:
        field === 'meetingNewDogs' && CAUTION_MEETING_STYLES.includes(value as DogMeetingStyle),
    })
  }

  add('meetingNewDogs', dog.meetingNewDogs, MEETING_BADGES)
  add('getsAlongWith', dog.getsAlongWith, SEX_PREFERENCE_BADGES)
  add('playStyle', dog.playStyle, PLAY_STYLE_BADGES)
  add('fineWithSizes', dog.fineWithSizes, SIZE_PREFERENCE_BADGES)

  // Stable sort: caution badges first, the rest keep their order
  return [...badges.filter((b) => b.caution), ...badges.filter((b) => !b.caution)]
}

/** Compact meta line parts, e.g. `['Indie', 'M', 'Large', 'b. 2019']`. */
export function formatDogMeta(dog: {
  breed?: string | null
  sex?: DogSex | null
  size?: DogSize | null
  birthYear?: number | null
}): string[] {
  const parts: string[] = []
  if (dog.breed) parts.push(dog.breed)
  if (dog.sex && DOG_SEX_SHORT_LABELS[dog.sex]) parts.push(DOG_SEX_SHORT_LABELS[dog.sex])
  if (dog.size && DOG_SIZE_LABELS[dog.size]) parts.push(DOG_SIZE_LABELS[dog.size])
  if (dog.birthYear) parts.push(`b. ${dog.birthYear}`)
  return parts
}
