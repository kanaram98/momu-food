-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "rider_at_shop_at" TIMESTAMP(3),
ADD COLUMN     "unreachable_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "delivery_checks" (
    "order_id" UUID NOT NULL,
    "otp_ok" BOOLEAN NOT NULL DEFAULT false,
    "otp_tries" INTEGER NOT NULL DEFAULT 0,
    "rider_lat" DOUBLE PRECISION,
    "rider_lng" DOUBLE PRECISION,
    "distance_m" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delivery_checks_pkey" PRIMARY KEY ("order_id")
);

-- AddForeignKey
ALTER TABLE "delivery_checks" ADD CONSTRAINT "delivery_checks_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
