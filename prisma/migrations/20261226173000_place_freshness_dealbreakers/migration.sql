-- CreateEnum
CREATE TYPE "PlaceCheckInStatus" AS ENUM ('CONFIRMED', 'TURNED_AWAY');

-- CreateEnum
CREATE TYPE "TurnedAwayReason" AS ENUM ('NO_DOGS_ANYMORE', 'SIZE_BREED_LIMIT', 'DAY_TIME_RESTRICTION', 'WEATHER_OUTDOOR_CLOSED');

-- AlterTable
ALTER TABLE "Location" ADD COLUMN     "coveredSeating" BOOLEAN,
ADD COLUMN     "hasTimeRestrictions" BOOLEAN,
ADD COLUMN     "largeDogsWelcome" BOOLEAN,
ADD COLUMN     "timeRestrictionsNote" TEXT;

-- CreateTable
CREATE TABLE "PlaceCheckIn" (
    "id" TEXT NOT NULL,
    "status" "PlaceCheckInStatus" NOT NULL,
    "reason" "TurnedAwayReason",
    "locationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaceCheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaceCheckIn_locationId_status_updatedAt_idx" ON "PlaceCheckIn"("locationId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "PlaceCheckIn_userId_idx" ON "PlaceCheckIn"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PlaceCheckIn_locationId_userId_key" ON "PlaceCheckIn"("locationId", "userId");

-- AddForeignKey
ALTER TABLE "PlaceCheckIn" ADD CONSTRAINT "PlaceCheckIn_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaceCheckIn" ADD CONSTRAINT "PlaceCheckIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
