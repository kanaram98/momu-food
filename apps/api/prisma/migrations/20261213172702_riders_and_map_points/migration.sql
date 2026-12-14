-- CreateEnum
CREATE TYPE "rider_state" AS ENUM ('offline', 'available', 'busy');

-- CreateEnum
CREATE TYPE "kyc_status" AS ENUM ('pending', 'verified', 'rejected');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "arrived_at" TIMESTAMP(3),
ADD COLUMN     "delivered_at" TIMESTAMP(3),
ADD COLUMN     "drop_lat" DOUBLE PRECISION,
ADD COLUMN     "drop_lng" DOUBLE PRECISION,
ADD COLUMN     "picked_at" TIMESTAMP(3),
ADD COLUMN     "rider_assigned_at" TIMESTAMP(3),
ADD COLUMN     "rider_id" UUID,
ADD COLUMN     "rider_pay_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "trip_meters" INTEGER;

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "riders" (
    "user_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "state" "rider_state" NOT NULL DEFAULT 'offline',
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "pause_reason" TEXT,
    "bike_no" TEXT NOT NULL,
    "dl_no" TEXT NOT NULL,
    "aadhaar_last4" TEXT,
    "kyc_status" "kyc_status" NOT NULL DEFAULT 'pending',
    "upi_id" TEXT NOT NULL,
    "emergency_phone" TEXT NOT NULL,
    "cash_limit_paise" INTEGER NOT NULL DEFAULT 200000,
    "trust_score" INTEGER NOT NULL DEFAULT 100,
    "last_lat" DOUBLE PRECISION,
    "last_lng" DOUBLE PRECISION,
    "last_seen_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "riders_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "riders_code_key" ON "riders"("code");

-- CreateIndex
CREATE INDEX "riders_state_paused_idx" ON "riders"("state", "paused");

-- CreateIndex
CREATE INDEX "orders_rider_id_status_idx" ON "orders"("rider_id", "status");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("user_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riders" ADD CONSTRAINT "riders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
