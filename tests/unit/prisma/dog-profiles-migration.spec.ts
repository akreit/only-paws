import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const MIGRATIONS = resolve(__dirname, '../../../prisma/migrations')
const sql = readFileSync(resolve(MIGRATIONS, '20270101120000_dog_profiles/migration.sql'), 'utf8')
const schema = readFileSync(resolve(__dirname, '../../../prisma/schema.prisma'), 'utf8')

/** Statement text without comments or extra whitespace. */
const statements = sql
  .replace(/--.*$/gm, '')
  .split(';')
  .map((s) => s.replace(/\s+/g, ' ').trim())
  .filter(Boolean)

function modelBlock(name: string): string {
  const match = schema.match(new RegExp(`model ${name} \\{([\\s\\S]*?)\\n\\}`))
  if (!match) throw new Error(`model ${name} not found`)
  return match[1]!
}

describe('dog profiles migration', () => {
  it('is the only migration adding the Dog table', () => {
    const folders = readdirSync(MIGRATIONS).filter((f) => f.endsWith('_dog_profiles'))
    expect(folders).toEqual(['20270101120000_dog_profiles'])
  })

  it.each([
    ['DogSex', "'MALE', 'FEMALE'"],
    ['DogSize', "'SMALL', 'MEDIUM', 'LARGE'"],
    ['DogSexPreference', "'MALES', 'FEMALES', 'BOTH', 'NOT_SURE'"],
    ['DogSizePreference', "'SMALL', 'BIG', 'BOTH', 'NOT_SURE'"],
    ['DogPlayStyle', "'GENTLE', 'ROUGH_WRESTLY', 'MIXED', 'NOT_SURE'"],
    ['DogMeetingStyle', "'EASYGOING', 'NEEDS_SLOW_INTRO', 'REACTIVE_ON_LEASH', 'NOT_SURE'"],
  ])('creates the %s enum', (name, values) => {
    expect(statements).toContain(`CREATE TYPE "${name}" AS ENUM (${values})`)
  })

  it('creates the Dog table with NOT_SURE fact defaults, the owner index and a cascading FK', () => {
    const table = statements.find((s) => s.startsWith('CREATE TABLE "Dog"'))
    expect(table).toBeDefined()
    for (const fact of ['getsAlongWith', 'fineWithSizes', 'playStyle', 'meetingNewDogs']) {
      expect(table).toMatch(new RegExp(`"${fact}" "Dog\\w+" NOT NULL DEFAULT 'NOT_SURE'`))
    }
    expect(table).toContain('"sex" "DogSex",')
    expect(table).toContain('"size" "DogSize",')
    expect(table).not.toMatch(/latitude|longitude|address/i)
    expect(statements).toContain(
      'CREATE INDEX "Dog_ownerId_createdAt_idx" ON "Dog"("ownerId", "createdAt")'
    )
    expect(statements).toContain(
      'ALTER TABLE "Dog" ADD CONSTRAINT "Dog_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE'
    )
  })

  it('copies dogName / dogBreed into one dog per user without dropping legacy columns yet', () => {
    const insertIndex = statements.findIndex((s) => s.startsWith('INSERT INTO "Dog"'))
    const createIndex = statements.findIndex((s) => s.startsWith('CREATE TABLE "Dog"'))
    expect(createIndex).toBeGreaterThan(-1)
    expect(insertIndex).toBeGreaterThan(createIndex)

    const insert = statements[insertIndex]!
    expect(insert).toContain(`'dog_' || md5(legacy."id" || ':migrated')`)
    expect(insert).toContain(
      'NULLIF(BTRIM("dogName", U&\'\\0009\\000A\\000B\\000C\\000D\\0020\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000\\FEFF\'), \'\') AS "dogName"'
    )
    expect(insert).toContain(
      'NULLIF(BTRIM("dogBreed", U&\'\\0009\\000A\\000B\\000C\\000D\\0020\\00A0\\1680\\2000\\2001\\2002\\2003\\2004\\2005\\2006\\2007\\2008\\2009\\200A\\2028\\2029\\202F\\205F\\3000\\FEFF\'), \'\') AS "dogBreed"'
    )
    expect(insert).toContain('COALESCE(legacy."dogName", \'My dog\'), legacy."dogBreed",')
    expect(insert).toContain("'NOT_SURE', 'NOT_SURE', 'NOT_SURE', 'NOT_SURE'")
    // Includes users marked as dog owners without a name or breed.
    expect(
      insert.endsWith(
        'FROM "User" ) AS legacy WHERE legacy."dogName" IS NOT NULL OR legacy."dogBreed" IS NOT NULL OR legacy."hasDog" = true'
      )
    ).toBe(true)

    // Backward-compatible with the previous deploy: legacy columns are dropped in a follow-up migration
    expect(sql).not.toMatch(/DROP COLUMN/i)
  })

  it('needs no Postgres extensions and leaves LostDogPost and the approx location alone', () => {
    expect(sql).not.toMatch(/CREATE EXTENSION|gen_random_uuid|uuid_generate/i)
    expect(sql).not.toContain('LostDogPost')
    expect(sql).not.toMatch(/approx|jitter/i)
  })

  it('matches the schema: User has dogs and keeps deprecated columns until follow-up drop', () => {
    const user = modelBlock('User')
    expect(user).toMatch(/\bdogs\s+Dog\[\]/)
    expect(user).toMatch(/\bhasDog\s+Boolean/)
    expect(user).toMatch(/\bdogName\s+String\?/)
    expect(user).toMatch(/\bdogBreed\s+String\?/)
    expect(modelBlock('LostDogPost')).toMatch(/\bdogName\s+String\b/)
    expect(modelBlock('Dog')).toMatch(/@@index\(\[ownerId, createdAt\]\)/)
  })
})
