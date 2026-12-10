-- Solana edition: merchants are paid in USDC on Solana, to one wallet each.
-- It drops the Zcash address pool and ZEC amounts, so it must run on its own database.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Invoice") OR EXISTS (SELECT 1 FROM "PaymentLink") THEN
    RAISE EXCEPTION 'The Solana edition needs its own database: this one already has Zcash invoices or payment links.';
  END IF;
END $$;

-- AlterEnum
BEGIN;
CREATE TYPE "Currency_new" AS ENUM ('USD', 'EUR', 'GBP', 'CAD', 'AUD', 'MYR', 'NGN', 'PHP');
ALTER TABLE "Invoice" ALTER COLUMN "currency" TYPE "Currency_new" USING ("currency"::text::"Currency_new");
ALTER TABLE "PaymentLink" ALTER COLUMN "currency" TYPE "Currency_new" USING ("currency"::text::"Currency_new");
ALTER TYPE "Currency" RENAME TO "Currency_old";
ALTER TYPE "Currency_new" RENAME TO "Currency";
DROP TYPE "public"."Currency_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_addressId_fkey";

-- DropForeignKey
ALTER TABLE "ShieldedAddress" DROP CONSTRAINT "ShieldedAddress_creatorId_fkey";

-- AlterTable
ALTER TABLE "Creator" ADD COLUMN     "solanaAddress" TEXT;

-- AlterTable
ALTER TABLE "Invoice" DROP COLUMN "addressId",
DROP COLUMN "addressReused",
DROP COLUMN "payerMarkedPaidAt",
DROP COLUMN "receivedUsd",
DROP COLUMN "receivedZats",
ADD COLUMN     "payReference" TEXT NOT NULL,
ADD COLUMN     "receivedUsdc" DECIMAL(20,6),
ADD COLUMN     "recipient" TEXT NOT NULL,
ADD COLUMN     "solanaPayTx" TEXT;

-- DropTable
DROP TABLE "ShieldedAddress";

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_payReference_key" ON "Invoice"("payReference");


-- CreateIndex
CREATE UNIQUE INDEX "Invoice_solanaPayTx_key" ON "Invoice"("solanaPayTx");

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "usdcDue" DECIMAL(20,6),
ADD COLUMN     "usdcDueAt" TIMESTAMP(3);

