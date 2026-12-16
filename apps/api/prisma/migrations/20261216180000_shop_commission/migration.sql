-- Momu commission per shop and frozen on each order (owner decided 2026-12-16: 10% default + GST).
ALTER TABLE "shops" ADD COLUMN "commission_bp" INTEGER NOT NULL DEFAULT 1000;

ALTER TABLE "orders" ADD COLUMN "commission_bp" INTEGER NOT NULL DEFAULT 1000;
