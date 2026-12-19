ALTER TABLE "account_payments" ADD COLUMN "discountCents" INTEGER NOT NULL DEFAULT 0 CHECK ("discountCents" >= 0);
