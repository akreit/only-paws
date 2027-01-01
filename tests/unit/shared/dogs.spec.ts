import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DOG_FACTS,
  DOG_FACTS,
  MAX_DOGS_PER_OWNER,
  formatDogMeta,
  getDogCompatibilityBadges,
  validateDogBirthYear,
  validateDogBreed,
  validateDogFact,
  validateDogInput,
  validateDogName,
  validateDogSex,
  validateDogSize,
} from '#shared/utils/dogs'

const NOW = new Date('2027-01-01T12:00:00Z')

describe('dog limits', () => {
  it('allows up to 5 dogs per owner', () => {
    expect(MAX_DOGS_PER_OWNER).toBe(5)
  })
})

describe('validateDogName', () => {
  it('trims and requires 1..60 characters', () => {
    expect(validateDogName('  Bruno ')).toEqual({ ok: true, value: 'Bruno' })
    expect(validateDogName('a'.repeat(60))).toMatchObject({ ok: true })
    expect(validateDogName('🐶'.repeat(60))).toMatchObject({ ok: true })
    expect(validateDogName('a'.repeat(61))).toMatchObject({ ok: false })
  })

  it.each([undefined, null, '', '   ', 5])('rejects %j', (value) => {
    expect(validateDogName(value)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/name/),
    })
  })
})

describe('validateDogBreed', () => {
  it('is optional free text up to 100 characters', () => {
    expect(validateDogBreed(undefined)).toEqual({ ok: true, value: null })
    expect(validateDogBreed(null)).toEqual({ ok: true, value: null })
    expect(validateDogBreed('   ')).toEqual({ ok: true, value: null })
    expect(validateDogBreed(' Mixed / indie ')).toEqual({ ok: true, value: 'Mixed / indie' })
    expect(validateDogBreed('a'.repeat(81))).toEqual({ ok: true, value: 'a'.repeat(81) })
    expect(validateDogBreed('a'.repeat(100))).toEqual({ ok: true, value: 'a'.repeat(100) })
    expect(validateDogBreed('a'.repeat(101))).toEqual({
      ok: false,
      error: 'Breed must be at most 100 characters',
    })
    expect(validateDogBreed(42)).toMatchObject({ ok: false })
  })
})

describe('validateDogSex / validateDogSize', () => {
  it('accepts the enums or null', () => {
    expect(validateDogSex('MALE')).toEqual({ ok: true, value: 'MALE' })
    expect(validateDogSex('FEMALE')).toEqual({ ok: true, value: 'FEMALE' })
    expect(validateDogSex(null)).toEqual({ ok: true, value: null })
    expect(validateDogSex('')).toEqual({ ok: true, value: null })
    expect(validateDogSex('male')).toMatchObject({ ok: false })
    expect(validateDogSize('SMALL')).toEqual({ ok: true, value: 'SMALL' })
    expect(validateDogSize('LARGE')).toEqual({ ok: true, value: 'LARGE' })
    expect(validateDogSize(undefined)).toEqual({ ok: true, value: null })
    expect(validateDogSize('HUGE')).toMatchObject({ ok: false })
  })
})

describe('validateDogBirthYear', () => {
  it('accepts integers from 1995 to the current year', () => {
    expect(validateDogBirthYear(1995, NOW)).toEqual({ ok: true, value: 1995 })
    expect(validateDogBirthYear(2027, NOW)).toEqual({ ok: true, value: 2027 })
    expect(validateDogBirthYear(null, NOW)).toEqual({ ok: true, value: null })
    expect(validateDogBirthYear(undefined, NOW)).toEqual({ ok: true, value: null })
    expect(validateDogBirthYear('', NOW)).toEqual({ ok: true, value: null })
  })

  it.each([1994, 2028, 2020.5, '2020', Number.NaN])('rejects %j', (value) => {
    expect(validateDogBirthYear(value, NOW)).toMatchObject({
      ok: false,
      error: 'Birth year must be a year between 1995 and 2027',
    })
  })
})

describe('validateDogFact', () => {
  it('defaults missing values to NOT_SURE and checks each field against its own enum', () => {
    expect(validateDogFact('getsAlongWith', undefined)).toEqual({ ok: true, value: 'NOT_SURE' })
    expect(validateDogFact('playStyle', null)).toEqual({ ok: true, value: 'NOT_SURE' })
    expect(validateDogFact('fineWithSizes', 'BIG')).toEqual({ ok: true, value: 'BIG' })
    expect(validateDogFact('meetingNewDogs', 'REACTIVE_ON_LEASH')).toEqual({
      ok: true,
      value: 'REACTIVE_ON_LEASH',
    })
    // BIG is a size preference, not a sex preference
    expect(validateDogFact('getsAlongWith', 'BIG')).toMatchObject({ ok: false })
    expect(validateDogFact('playStyle', 'EASYGOING')).toMatchObject({ ok: false })
  })
})

describe('validateDogInput', () => {
  it('validates a full create body and defaults the facts to NOT_SURE', () => {
    const result = validateDogInput(
      { name: ' Coco ', breed: 'Beagle', sex: 'FEMALE', size: 'SMALL', birthYear: 2021 },
      { now: NOW }
    )
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Coco',
        breed: 'Beagle',
        sex: 'FEMALE',
        size: 'SMALL',
        birthYear: 2021,
        ...DEFAULT_DOG_FACTS,
      },
    })
  })

  it('only requires a name on create', () => {
    const result = validateDogInput({ name: 'Bruno' })
    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Bruno',
        breed: null,
        sex: null,
        size: null,
        birthYear: null,
        getsAlongWith: 'NOT_SURE',
        fineWithSizes: 'NOT_SURE',
        playStyle: 'NOT_SURE',
        meetingNewDogs: 'NOT_SURE',
      },
    })
  })

  it('collects one error per invalid field', () => {
    const result = validateDogInput(
      { name: '', sex: 'X', size: 'HUGE', birthYear: 1900, playStyle: 'WILD' },
      { now: NOW }
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.map((e) => e.field)).toEqual([
      'name',
      'sex',
      'size',
      'birthYear',
      'playStyle',
    ])
  })

  it('returns only the present fields for a partial edit', () => {
    expect(validateDogInput({ playStyle: 'GENTLE' }, { partial: true })).toEqual({
      ok: true,
      value: { playStyle: 'GENTLE' },
    })
    expect(validateDogInput({ breed: null, sex: null }, { partial: true })).toEqual({
      ok: true,
      value: { breed: null, sex: null },
    })
    expect(validateDogInput({}, { partial: true })).toEqual({ ok: true, value: {} })
    expect(validateDogInput({ name: '  ' }, { partial: true })).toMatchObject({ ok: false })
  })

  it('ignores unknown fields', () => {
    const result = validateDogInput({ name: 'Rex', ownerId: 'x', photoUrl: 'https://evil' })
    expect(result.ok && Object.keys(result.value)).not.toContain('ownerId')
    expect(result.ok && Object.keys(result.value)).not.toContain('photoUrl')
  })

  it.each([null, 'x', [], 3])('rejects a non-object body %j', (body) => {
    expect(validateDogInput(body)).toEqual({
      ok: false,
      errors: [{ field: 'body', message: 'Body must be an object' }],
    })
  })
})

describe('getDogCompatibilityBadges', () => {
  it('returns nothing when every fact is "Not sure"', () => {
    expect(getDogCompatibilityBadges(DEFAULT_DOG_FACTS)).toEqual([])
    expect(getDogCompatibilityBadges({})).toEqual([])
    expect(getDogCompatibilityBadges(null)).toEqual([])
  })

  it('puts "Needs slow intro" first with the caution flag', () => {
    const badges = getDogCompatibilityBadges({
      getsAlongWith: 'FEMALES',
      fineWithSizes: 'BOTH',
      playStyle: 'GENTLE',
      meetingNewDogs: 'NEEDS_SLOW_INTRO',
    })
    expect(badges).toEqual([
      { key: 'meetingNewDogs-NEEDS_SLOW_INTRO', label: 'Needs slow intro', caution: true },
      { key: 'getsAlongWith-FEMALES', label: 'Good with females', caution: false },
      { key: 'playStyle-GENTLE', label: 'Gentle', caution: false },
      { key: 'fineWithSizes-BOTH', label: 'Fine with all sizes', caution: false },
    ])
  })

  it('puts "Reactive on leash" first with the caution flag', () => {
    const badges = getDogCompatibilityBadges({
      getsAlongWith: 'MALES',
      playStyle: 'ROUGH_WRESTLY',
      meetingNewDogs: 'REACTIVE_ON_LEASH',
    })
    expect(badges[0]).toEqual({
      key: 'meetingNewDogs-REACTIVE_ON_LEASH',
      label: 'Reactive on leash',
      caution: true,
    })
    expect(badges.slice(1).every((b) => !b.caution)).toBe(true)
  })

  it('omits NOT_SURE values and keeps "Easygoing" as a normal badge', () => {
    const badges = getDogCompatibilityBadges({
      getsAlongWith: 'BOTH',
      fineWithSizes: 'NOT_SURE',
      playStyle: 'ROUGH_WRESTLY',
      meetingNewDogs: 'EASYGOING',
    })
    expect(badges.map((b) => b.label)).toEqual(['Easygoing', 'Good with both', 'Rough & wrestly'])
    expect(badges.some((b) => b.caution)).toBe(false)
  })

  it('labels every option', () => {
    const labels = (facts: Parameters<typeof getDogCompatibilityBadges>[0]) =>
      getDogCompatibilityBadges(facts).map((b) => b.label)
    expect(labels({ getsAlongWith: 'MALES' })).toEqual(['Good with males'])
    expect(labels({ playStyle: 'MIXED' })).toEqual(['Mixed play'])
    expect(labels({ fineWithSizes: 'SMALL' })).toEqual(['Fine with small dogs'])
    expect(labels({ fineWithSizes: 'BIG' })).toEqual(['Fine with big dogs'])
  })

  it('has unique keys even when two facts share a value', () => {
    const keys = getDogCompatibilityBadges({ getsAlongWith: 'BOTH', fineWithSizes: 'BOTH' }).map(
      (b) => b.key
    )
    expect(new Set(keys).size).toBe(2)
  })
})

describe('formatDogMeta', () => {
  it('lists breed, short sex, size and birth year when set', () => {
    expect(formatDogMeta({ breed: 'Indie', sex: 'MALE', size: 'LARGE', birthYear: 2019 })).toEqual([
      'Indie',
      'M',
      'Large',
      'b. 2019',
    ])
    expect(formatDogMeta({ sex: 'FEMALE', size: 'SMALL' })).toEqual(['F', 'Small'])
    expect(formatDogMeta({ breed: null, sex: null, size: null, birthYear: null })).toEqual([])
  })
})

describe('DOG_FACTS', () => {
  it('offers "Not sure" as the last chip of every fact row', () => {
    expect(DOG_FACTS.map((f) => f.field)).toEqual([
      'getsAlongWith',
      'fineWithSizes',
      'playStyle',
      'meetingNewDogs',
    ])
    for (const fact of DOG_FACTS) {
      expect(fact.options.at(-1)).toEqual({ value: 'NOT_SURE', label: 'Not sure' })
      expect(fact.options).toHaveLength(4)
    }
  })
})
