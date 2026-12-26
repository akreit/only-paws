-- CreateEnum
CREATE TYPE "ChatRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "discoverablePromptDismissedAt" TIMESTAMP(3),
ADD COLUMN     "neighborhood" TEXT;

-- CreateTable
CREATE TABLE "ChatRequest" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "message" TEXT,
    "status" "ChatRequestStatus" NOT NULL DEFAULT 'PENDING',
    "pairKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatRequest_pairKey_key" ON "ChatRequest"("pairKey");

-- CreateIndex
CREATE INDEX "ChatRequest_recipientId_status_idx" ON "ChatRequest"("recipientId", "status");

-- CreateIndex
CREATE INDEX "ChatRequest_senderId_status_idx" ON "ChatRequest"("senderId", "status");

-- CreateIndex
CREATE INDEX "ChatRequest_senderId_createdAt_idx" ON "ChatRequest"("senderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChatRequest_senderId_recipientId_key" ON "ChatRequest"("senderId", "recipientId");

-- AddForeignKey
ALTER TABLE "ChatRequest" ADD CONSTRAINT "ChatRequest_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatRequest" ADD CONSTRAINT "ChatRequest_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
