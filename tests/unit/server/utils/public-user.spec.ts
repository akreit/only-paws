import { describe, expect, it } from 'vitest'
import {
  PEOPLE_CARD_SELECT,
  PUBLIC_DOG_SELECT,
  PUBLIC_USER_SELECT,
  toPeopleCard,
} from '../../../../src/server/utils/public-user'

describe('public user selects', () => {
  it('embeds only id, username and avatars for authors, uploaders and commenters', () => {
    expect(Object.keys(PUBLIC_USER_SELECT).sort()).toEqual([
      'avatarUrl',
      'id',
      'profilePhotoUrl',
      'username',
    ])
  })

  it('adds profile details only for Meet people cards, never private fields', () => {
    expect(Object.keys(PEOPLE_CARD_SELECT).sort()).toEqual([
      'avatarUrl',
      'bio',
      'discoverable',
      'dogs',
      'homeCity',
      'id',
      'lookingFor',
      'neighborhood',
      'profilePhotoUrl',
      'username',
    ])
  })

  it('embeds dogs oldest first with public fields only (no photo public id, owner or location)', () => {
    expect(PEOPLE_CARD_SELECT.dogs.select).toBe(PUBLIC_DOG_SELECT)
    expect(PEOPLE_CARD_SELECT.dogs.orderBy[0]).toEqual({ createdAt: 'asc' })
    expect(Object.keys(PUBLIC_DOG_SELECT).sort()).toEqual([
      'birthYear',
      'breed',
      'fineWithSizes',
      'getsAlongWith',
      'id',
      'meetingNewDogs',
      'name',
      'photoUrl',
      'playStyle',
      'sex',
      'size',
    ])
  })

  it('derives hasDog from having at least one dog', () => {
    expect(toPeopleCard({ id: 'a', dogs: [{ id: 'd' }] })).toEqual({
      id: 'a',
      dogs: [{ id: 'd' }],
      hasDog: true,
    })
    expect(toPeopleCard({ id: 'a', dogs: [] }).hasDog).toBe(false)
    expect(toPeopleCard({ id: 'a' }).hasDog).toBe(false)
  })
})
