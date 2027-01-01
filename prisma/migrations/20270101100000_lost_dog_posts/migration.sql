-- CreateEnum
CREATE TYPE "LostDogStatus" AS ENUM ('LOST', 'FOUND');

-- CreateTable
CREATE TABLE "LostDogPost" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "dogName" TEXT NOT NULL,
    "photoUrls" TEXT[],
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "areaLabel" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "contactPhone" TEXT NOT NULL,
    "showPhone" BOOLEAN NOT NULL DEFAULT true,
    "offerWhatsApp" BOOLEAN NOT NULL DEFAULT true,
    "status" "LostDogStatus" NOT NULL DEFAULT 'LOST',
    "foundAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LostDogPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LostDogPost_ownerId_status_expiresAt_idx" ON "LostDogPost"("ownerId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "LostDogPost_status_expiresAt_latitude_longitude_idx" ON "LostDogPost"("status", "expiresAt", "latitude", "longitude");

-- AddForeignKey
ALTER TABLE "LostDogPost" ADD CONSTRAINT "LostDogPost_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
