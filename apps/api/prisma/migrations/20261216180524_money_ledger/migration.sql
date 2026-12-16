-- CreateEnum
CREATE TYPE "ledger_owner_type" AS ENUM ('student', 'shop', 'rider', 'momu', 'gst', 'gateway', 'cash');

-- CreateEnum
CREATE TYPE "ledger_account_kind" AS ENUM ('credit_wallet', 'dues', 'payable', 'earnings', 'cash_held', 'revenue', 'expense', 'gst_payable', 'clearing');

-- CreateEnum
CREATE TYPE "ledger_txn_type" AS ENUM ('order_settlement', 'cancel_fee', 'refusal_fee', 'refund', 'late_credit', 'goodwill_credit', 'promo_credit', 'fine', 'gateway_fee', 'payout', 'rider_dues_paid', 'adjustment', 'reversal');

-- CreateEnum
CREATE TYPE "payee_type" AS ENUM ('shop', 'rider');

-- CreateEnum
CREATE TYPE "payout_status" AS ENUM ('pending', 'paid', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "payout_method" AS ENUM ('manual_upi', 'api');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "commission_bp" INTEGER NOT NULL DEFAULT 1000,
ADD COLUMN     "commission_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "gst_on_commission_paise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "shops" ADD COLUMN     "commission_bp" INTEGER NOT NULL DEFAULT 1000;

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" UUID NOT NULL,
    "owner_type" "ledger_owner_type" NOT NULL,
    "owner_id" UUID,
    "kind" "ledger_account_kind" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_transactions" (
    "id" UUID NOT NULL,
    "type" "ledger_txn_type" NOT NULL,
    "order_id" UUID,
    "complaint_id" UUID,
    "payout_id" UUID,
    "reverses_id" UUID,
    "note" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" BIGSERIAL NOT NULL,
    "transaction_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_balances" (
    "account_id" UUID NOT NULL,
    "balance_paise" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_balances_pkey" PRIMARY KEY ("account_id")
);

-- CreateTable
CREATE TABLE "payouts" (
    "id" UUID NOT NULL,
    "payee_type" "payee_type" NOT NULL,
    "payee_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "period_from" DATE NOT NULL,
    "period_to" DATE NOT NULL,
    "status" "payout_status" NOT NULL DEFAULT 'pending',
    "method" "payout_method" NOT NULL DEFAULT 'manual_upi',
    "utr_ref" TEXT,
    "paid_at" TIMESTAMP(3),
    "paid_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_lines" (
    "id" UUID NOT NULL,
    "payout_id" UUID NOT NULL,
    "ledger_transaction_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,

    CONSTRAINT "payout_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_owner_type_owner_id_kind_key" ON "ledger_accounts"("owner_type", "owner_id", "kind") NULLS NOT DISTINCT;

-- CreateIndex
CREATE INDEX "ledger_transactions_order_id_type_idx" ON "ledger_transactions"("order_id", "type");

-- CreateIndex
CREATE INDEX "ledger_transactions_type_created_at_idx" ON "ledger_transactions"("type", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_account_id_created_at_idx" ON "ledger_entries"("account_id", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_transaction_id_idx" ON "ledger_entries"("transaction_id");

-- CreateIndex
CREATE INDEX "payouts_payee_type_payee_id_status_idx" ON "payouts"("payee_type", "payee_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "payout_lines_ledger_transaction_id_key" ON "payout_lines"("ledger_transaction_id");

-- CreateIndex
CREATE INDEX "payout_lines_payout_id_idx" ON "payout_lines"("payout_id");

-- AddForeignKey
ALTER TABLE "ledger_transactions" ADD CONSTRAINT "ledger_transactions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_balances" ADD CONSTRAINT "account_balances_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_lines" ADD CONSTRAINT "payout_lines_payout_id_fkey" FOREIGN KEY ("payout_id") REFERENCES "payouts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_lines" ADD CONSTRAINT "payout_lines_ledger_transaction_id_fkey" FOREIGN KEY ("ledger_transaction_id") REFERENCES "ledger_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ───────────── Doc 05 section 7: the ledger's own rules, kept by the database ─────────────

-- Momu-wide accounts have no owner id: still only one of each (Postgres 15+).
-- (The unique index above is NULLS NOT DISTINCT for that reason.)

ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_not_zero" CHECK ("amount_paise" <> 0);
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_amount_positive" CHECK ("amount_paise" > 0);
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_period_order" CHECK ("period_to" >= "period_from");
ALTER TABLE "shops" ADD CONSTRAINT "shops_commission_bp_range" CHECK ("commission_bp" BETWEEN 0 AND 5000);
ALTER TABLE "orders" ADD CONSTRAINT "orders_commission_bp_range" CHECK ("commission_bp" BETWEEN 0 AND 5000);

-- append_only: ledger rows are never changed or deleted; a mistake gets a reversal transaction.
CREATE FUNCTION momu_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows are never changed or deleted; add a reversal instead', TG_TABLE_NAME;
END $$;
CREATE TRIGGER ledger_transactions_append_only BEFORE UPDATE OR DELETE ON "ledger_transactions"
  FOR EACH ROW EXECUTE FUNCTION momu_append_only();
CREATE TRIGGER ledger_entries_append_only BEFORE UPDATE OR DELETE ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION momu_append_only();

-- ledger_zero_sum: the entries of each transaction add up to zero (checked at commit).
CREATE FUNCTION momu_ledger_zero_sum() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE total bigint;
BEGIN
  SELECT COALESCE(SUM(amount_paise), 0) INTO total FROM ledger_entries WHERE transaction_id = NEW.transaction_id;
  IF total <> 0 THEN
    RAISE EXCEPTION 'Ledger transaction % does not add up to zero (off by % paise)', NEW.transaction_id, total;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER ledger_zero_sum AFTER INSERT ON "ledger_entries"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION momu_ledger_zero_sum();

-- ledger_balance: account_balances follows every new entry.
CREATE FUNCTION momu_ledger_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO account_balances (account_id, balance_paise, updated_at)
  VALUES (NEW.account_id, NEW.amount_paise, now())
  ON CONFLICT (account_id) DO UPDATE
    SET balance_paise = account_balances.balance_paise + EXCLUDED.balance_paise, updated_at = now();
  RETURN NULL;
END $$;
CREATE TRIGGER ledger_balance AFTER INSERT ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION momu_ledger_balance();
