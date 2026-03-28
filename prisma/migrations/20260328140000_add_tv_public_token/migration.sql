-- AlterTable
ALTER TABLE "events" ADD COLUMN     "tvPublicToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "events_tvPublicToken_key" ON "events"("tvPublicToken");
