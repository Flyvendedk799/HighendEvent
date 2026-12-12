-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "billingState" TEXT NOT NULL DEFAULT 'inactive',
ADD COLUMN     "requestedPlan" "PlanTier",
ADD COLUMN     "trialEndsAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "agreement" TEXT,
ADD COLUMN     "design" JSONB,
ADD COLUMN     "designDraft" JSONB,
ADD COLUMN     "industry" TEXT NOT NULL DEFAULT 'general',
ADD COLUMN     "visibility" TEXT NOT NULL DEFAULT 'LIVE';

-- AlterTable
ALTER TABLE "StaffUser" ADD COLUMN     "resetHash" TEXT,
ADD COLUMN     "resetUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "resetHash" TEXT,
ADD COLUMN     "resetUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "costMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "hourlyPriceMinor" INTEGER,
ADD COLUMN     "seasonEnd" TEXT,
ADD COLUMN     "seasonPriceMinor" INTEGER,
ADD COLUMN     "seasonStart" TEXT,
ADD COLUMN     "weeklyPriceMinor" INTEGER;

-- AlterTable
ALTER TABLE "ProductUnit" ADD COLUMN     "bookingId" TEXT;

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "hours" INTEGER;

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "collectedMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isTest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "refundedMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "remindersSent" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "signedAt" TIMESTAMP(3),
ADD COLUMN     "signedName" TEXT,
ADD COLUMN     "signedTerms" TEXT;

-- AlterTable
ALTER TABLE "BookingItem" ADD COLUMN     "hours" INTEGER;

-- CreateTable
CREATE TABLE "BillingEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "bookingId" TEXT,
    "kind" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BillingEvent_tenantId_createdAt_idx" ON "BillingEvent"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingEvent_tenantId_reference_key" ON "BillingEvent"("tenantId", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "StaffUser_resetHash_key" ON "StaffUser"("resetHash");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_resetHash_key" ON "Customer"("resetHash");

-- CreateIndex
CREATE UNIQUE INDEX "ProductUnit_productId_serial_key" ON "ProductUnit"("productId", "serial");

-- AddForeignKey
ALTER TABLE "ProductUnit" ADD CONSTRAINT "ProductUnit_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingEvent" ADD CONSTRAINT "BillingEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingEvent" ADD CONSTRAINT "BillingEvent_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
