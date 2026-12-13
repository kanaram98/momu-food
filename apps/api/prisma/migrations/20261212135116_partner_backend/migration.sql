-- Partner backend: users, login sessions, shop staff, menu categories and orders.
-- Edited by hand so the existing shops and menu items keep working (see the notes below).

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('student', 'shop_owner', 'shop_staff', 'rider', 'admin', 'support');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('active', 'paused', 'blocked', 'removed');

-- CreateEnum
CREATE TYPE "shop_status" AS ENUM ('pending', 'active', 'paused', 'removed');

-- CreateEnum
CREATE TYPE "staff_role" AS ENUM ('owner', 'staff');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('placed', 'accepted', 'ready', 'picked_up', 'delivered', 'undelivered', 'rejected', 'cancelled', 'expired');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('cod', 'online');

-- CreateEnum
CREATE TYPE "order_payment_status" AS ENUM ('cod_due', 'cod_collected', 'pending', 'paid', 'failed', 'refunded', 'partly_refunded');

-- CreateEnum
CREATE TYPE "actor_type" AS ENUM ('student', 'shop', 'rider', 'admin', 'system');

-- AlterTable: existing shops get a placeholder phone and become active,
-- then the temporary defaults are removed so new shops must give a real phone.
ALTER TABLE "shops" ADD COLUMN     "avg_prep_min" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "busy_extra_min" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "busy_until" TIMESTAMP(3),
ADD COLUMN     "max_open_orders" INTEGER,
ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '+910000000000',
ADD COLUMN     "status" "shop_status" NOT NULL DEFAULT 'pending',
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "shops" SET "status" = 'active';
ALTER TABLE "shops" ALTER COLUMN "phone" DROP DEFAULT, ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "role" "user_role" NOT NULL,
    "status" "user_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "app" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_staff" (
    "id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "staff_role" "staff_role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- AlterTable: every existing item goes into a new "Menu" category of its shop,
-- then category_id becomes required.
ALTER TABLE "menu_items" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "category_id" UUID,
ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "sort" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
INSERT INTO "menu_categories" ("id", "shop_id", "name", "updated_at")
  SELECT gen_random_uuid(), "id", 'Menu', CURRENT_TIMESTAMP FROM "shops";
UPDATE "menu_items" mi SET "category_id" = mc."id" FROM "menu_categories" mc WHERE mc."shop_id" = mi."shop_id";
ALTER TABLE "menu_items" ALTER COLUMN "category_id" SET NOT NULL, ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "order_counters" (
    "day" TEXT NOT NULL,
    "last_no" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "order_counters_pkey" PRIMARY KEY ("day")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "order_no" TEXT NOT NULL,
    "student_id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'placed',
    "payment_method" "payment_method" NOT NULL,
    "payment_status" "order_payment_status" NOT NULL,
    "drop_snapshot" JSONB NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "delivery_otp_hash" TEXT NOT NULL,
    "student_note" TEXT,
    "prep_min" INTEGER,
    "items_paise" INTEGER NOT NULL,
    "packaging_paise" INTEGER NOT NULL DEFAULT 0,
    "gst_food_paise" INTEGER NOT NULL DEFAULT 0,
    "delivery_fee_paise" INTEGER NOT NULL DEFAULT 0,
    "delivery_gst_paise" INTEGER NOT NULL DEFAULT 0,
    "platform_fee_paise" INTEGER NOT NULL DEFAULT 0,
    "platform_gst_paise" INTEGER NOT NULL DEFAULT 0,
    "grand_total_paise" INTEGER NOT NULL,
    "placed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMP(3),
    "ready_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "cancelled_by" "actor_type",
    "cancel_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "menu_item_id" UUID,
    "name" TEXT NOT NULL,
    "is_veg" BOOLEAN NOT NULL,
    "unit_paise" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "line_paise" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_events" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from_status" "order_status",
    "to_status" "order_status",
    "event" TEXT NOT NULL,
    "actor_type" "actor_type" NOT NULL,
    "actor_id" UUID,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "shop_staff_shop_id_user_id_key" ON "shop_staff"("shop_id", "user_id");

-- CreateIndex
CREATE INDEX "menu_categories_shop_id_sort_idx" ON "menu_categories"("shop_id", "sort");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_no_key" ON "orders"("order_no");

-- CreateIndex
CREATE INDEX "orders_shop_id_status_idx" ON "orders"("shop_id", "status");

-- CreateIndex
CREATE INDEX "orders_student_id_placed_at_idx" ON "orders"("student_id", "placed_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "orders_student_id_idempotency_key_key" ON "orders"("student_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "menu_items_shop_id_active_sort_idx" ON "menu_items"("shop_id", "active", "sort");

-- CreateIndex
CREATE INDEX "shops_status_is_open_idx" ON "shops"("status", "is_open");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_staff" ADD CONSTRAINT "shop_staff_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_staff" ADD CONSTRAINT "shop_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "menu_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "menu_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Safety checks the database enforces even if the API has a bug (doc 05 limits).
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_price_range" CHECK ("price_paise" BETWEEN 100 AND 500000);
ALTER TABLE "shops" ADD CONSTRAINT "shops_packaging_range" CHECK ("packaging_paise" BETWEEN 0 AND 10000);
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_qty_range" CHECK ("qty" BETWEEN 1 AND 50);
ALTER TABLE "orders" ADD CONSTRAINT "orders_money_not_negative" CHECK (
  "items_paise" >= 0 AND "packaging_paise" >= 0 AND "gst_food_paise" >= 0 AND "delivery_fee_paise" >= 0
  AND "delivery_gst_paise" >= 0 AND "platform_fee_paise" >= 0 AND "platform_gst_paise" >= 0 AND "grand_total_paise" >= 0);
