-- AlterEnum
ALTER TYPE "LocationType" ADD VALUE 'DAYCARE_BOARDING';

-- CreateEnum
CREATE TYPE "BoardingSetupType" AS ENUM ('FACILITY', 'HOME_BOARDING');

-- CreateEnum
CREATE TYPE "BoardingServiceType" AS ENUM ('DAYCARE_ONLY', 'OVERNIGHT_BOARDING', 'BOTH');

-- AlterTable
ALTER TABLE "Location" ADD COLUMN     "instagramHandle" TEXT,
ADD COLUMN     "boardingSetupType" "BoardingSetupType",
ADD COLUMN     "boardingServiceType" "BoardingServiceType",
ADD COLUMN     "boardingCageFree" BOOLEAN,
ADD COLUMN     "boardingOvernightStaff" BOOLEAN;
