-- CreateEnum
CREATE TYPE "credit_kind" AS ENUM ('refund', 'late_credit', 'goodwill_credit', 'promo_credit', 'used', 'given_back');

-- CreateEnum
CREATE TYPE "file_kind" AS ENUM ('packing_photo', 'gate_photo', 'complaint_photo', 'menu_photo', 'shop_photo', 'profile_photo', 'document');

-- CreateEnum
CREATE TYPE "complaint_type" AS ENUM ('missing_item', 'wrong_item', 'spilled', 'late', 'not_received', 'quality', 'other');

-- CreateEnum
CREATE TYPE "complaint_status" AS ENUM ('open', 'auto_approved', 'auto_rejected', 'approved', 'rejected', 'withdrawn');

-- CreateEnum
CREATE TYPE "fault_party" AS ENUM ('shop', 'rider', 'student', 'momu', 'unclear', 'none');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "credit_used_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "dues_paise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "student_dues" ADD COLUMN     "paid_order_id" UUID;

-- CreateTable
CREATE TABLE "student_credits" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "credit_kind" NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "order_id" UUID,
    "complaint_id" UUID,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_credits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "kind" "file_kind" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "data" BYTEA,
    "uploaded_by" UUID NOT NULL,
    "private" BOOLEAN NOT NULL DEFAULT true,
    "delete_after" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "raised_by" UUID NOT NULL,
    "type" "complaint_type" NOT NULL,
    "text" TEXT,
    "item_ids" JSONB NOT NULL DEFAULT '[]',
    "photo_file_id" UUID,
    "status" "complaint_status" NOT NULL DEFAULT 'open',
    "fault" "fault_party",
    "refund_paise" INTEGER NOT NULL DEFAULT 0,
    "refund_to" TEXT,
    "decided_by" UUID,
    "decision_note" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "student_credits_user_id_created_at_idx" ON "student_credits"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "student_credits_order_id_idx" ON "student_credits"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "files_storage_key_key" ON "files"("storage_key");

-- CreateIndex
CREATE INDEX "complaints_order_id_idx" ON "complaints"("order_id");

-- CreateIndex
CREATE INDEX "complaints_status_created_at_idx" ON "complaints"("status", "created_at");

-- CreateIndex
CREATE INDEX "student_dues_paid_order_id_idx" ON "student_dues"("paid_order_id");

-- AddForeignKey
ALTER TABLE "student_dues" ADD CONSTRAINT "student_dues_paid_order_id_fkey" FOREIGN KEY ("paid_order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_credits" ADD CONSTRAINT "student_credits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_credits" ADD CONSTRAINT "student_credits_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_raised_by_fkey" FOREIGN KEY ("raised_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_photo_file_id_fkey" FOREIGN KEY ("photo_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
