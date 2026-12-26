-- AlterEnum
ALTER TYPE "LocationType" ADD VALUE 'WALKING_STRETCH';

-- CreateEnum
CREATE TYPE "BestTimeOfDay" AS ENUM ('EARLY_MORNING', 'DAYTIME', 'EVENING', 'ANYTIME');

-- AlterTable
ALTER TABLE "Location" ADD COLUMN     "bestTimeOfDay" "BestTimeOfDay",
ADD COLUMN     "shadedWellLit" BOOLEAN,
ADD COLUMN     "sidewalkLowTraffic" BOOLEAN;
