-- CreateEnum
CREATE TYPE "offer_response" AS ENUM ('pending', 'accepted', 'skipped', 'timeout', 'withdrawn');

-- AlterTable
ALTER TABLE "riders" ADD COLUMN     "heading_area_id" UUID,
ADD COLUMN     "heading_set_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "areas" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "radius_m" INTEGER NOT NULL DEFAULT 1000,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dispatch_offers" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "rider_id" UUID NOT NULL,
    "offered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "response" "offer_response" NOT NULL DEFAULT 'pending',
    "responded_at" TIMESTAMP(3),
    "score" INTEGER NOT NULL,
    "route_match" BOOLEAN NOT NULL DEFAULT false,
    "batched" BOOLEAN NOT NULL DEFAULT false,
    "pay_paise" INTEGER NOT NULL,
    "rider_meters" INTEGER NOT NULL,

    CONSTRAINT "dispatch_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "areas_name_key" ON "areas"("name");

-- CreateIndex
CREATE INDEX "dispatch_offers_order_id_idx" ON "dispatch_offers"("order_id");

-- CreateIndex
CREATE INDEX "dispatch_offers_rider_id_response_idx" ON "dispatch_offers"("rider_id", "response");

-- CreateIndex
CREATE INDEX "dispatch_offers_response_expires_at_idx" ON "dispatch_offers"("response", "expires_at");

-- AddForeignKey
ALTER TABLE "riders" ADD CONSTRAINT "riders_heading_area_id_fkey" FOREIGN KEY ("heading_area_id") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispatch_offers" ADD CONSTRAINT "dispatch_offers_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispatch_offers" ADD CONSTRAINT "dispatch_offers_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "riders"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only one pending offer per order and one per rider (doc 05): two riders can never hold
-- the same order, and a rider never sees two offers at once. Prisma can't write partial
-- indexes, so they are added here by hand.
CREATE UNIQUE INDEX "dispatch_offers_one_pending_per_order" ON "dispatch_offers"("order_id") WHERE "response" = 'pending';
CREATE UNIQUE INDEX "dispatch_offers_one_pending_per_rider" ON "dispatch_offers"("rider_id") WHERE "response" = 'pending';
