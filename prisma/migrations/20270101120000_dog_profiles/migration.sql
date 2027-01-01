-- CreateEnum
CREATE TYPE "DogSex" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "DogSize" AS ENUM ('SMALL', 'MEDIUM', 'LARGE');

-- CreateEnum
CREATE TYPE "DogSexPreference" AS ENUM ('MALES', 'FEMALES', 'BOTH', 'NOT_SURE');

-- CreateEnum
CREATE TYPE "DogSizePreference" AS ENUM ('SMALL', 'BIG', 'BOTH', 'NOT_SURE');

-- CreateEnum
CREATE TYPE "DogPlayStyle" AS ENUM ('GENTLE', 'ROUGH_WRESTLY', 'MIXED', 'NOT_SURE');

-- CreateEnum
CREATE TYPE "DogMeetingStyle" AS ENUM ('EASYGOING', 'NEEDS_SLOW_INTRO', 'REACTIVE_ON_LEASH', 'NOT_SURE');

-- CreateTable
CREATE TABLE "Dog" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "photoUrl" TEXT,
    "photoPublicId" TEXT,
    "breed" TEXT,
    "sex" "DogSex",
    "size" "DogSize",
    "birthYear" INTEGER,
    "getsAlongWith" "DogSexPreference" NOT NULL DEFAULT 'NOT_SURE',
    "fineWithSizes" "DogSizePreference" NOT NULL DEFAULT 'NOT_SURE',
    "playStyle" "DogPlayStyle" NOT NULL DEFAULT 'NOT_SURE',
    "meetingNewDogs" "DogMeetingStyle" NOT NULL DEFAULT 'NOT_SURE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Dog_ownerId_createdAt_idx" ON "Dog"("ownerId", "createdAt");

-- AddForeignKey
ALTER TABLE "Dog" ADD CONSTRAINT "Dog_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate the legacy single-dog fields into one Dog per user, so nobody loses data.
-- The id is deterministic (no extensions needed) and unique because User.id is unique.
INSERT INTO "Dog" (
    "id",
    "ownerId",
    "name",
    "breed",
    "getsAlongWith",
    "fineWithSizes",
    "playStyle",
    "meetingNewDogs",
    "createdAt",
    "updatedAt"
)
SELECT
    'dog_' || md5(legacy."id" || ':migrated'),
    legacy."id",
    COALESCE(legacy."dogName", 'My dog'),
    legacy."dogBreed",
    'NOT_SURE',
    'NOT_SURE',
    'NOT_SURE',
    'NOT_SURE',
    legacy."createdAt",
    legacy."updatedAt"
FROM (
    -- Trim the same whitespace as JavaScript's trim(); default BTRIM removes only spaces.
    SELECT
        "id",
        NULLIF(BTRIM("dogName", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '') AS "dogName",
        NULLIF(BTRIM("dogBreed", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '') AS "dogBreed",
        "hasDog",
        "createdAt",
        "updatedAt"
    FROM "User"
) AS legacy
-- Keep every user who has legacy dog details or is marked as a dog owner.
WHERE legacy."dogName" IS NOT NULL
   OR legacy."dogBreed" IS NOT NULL
   OR legacy."hasDog" = true;

-- Legacy columns ("dogName", "dogBreed", "hasDog") are intentionally kept in this migration
-- so the previous deploy keeps serving during rollout and shared-DB previews don't break.
-- App code no longer reads or writes them; drop them in a follow-up migration after deploy.
