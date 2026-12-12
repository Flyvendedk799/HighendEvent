ALTER TABLE "BlackoutDate" ADD COLUMN "unitId" TEXT;
ALTER TABLE "BlackoutDate" ADD CONSTRAINT "BlackoutDate_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "ProductUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "BlackoutDate_unitId_idx" ON "BlackoutDate"("unitId");
