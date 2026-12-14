BEGIN;
ALTER TABLE "merchants" ADD COLUMN "isSuperWholesale" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "products" ADD COLUMN "superWholesalePriceCents" INTEGER;
UPDATE "products" SET "superWholesalePriceCents" =
  CASE WHEN "wholesalePriceCents" > 200 THEN "wholesalePriceCents" - 200 ELSE "wholesalePriceCents" END;
ALTER TABLE "products" ALTER COLUMN "superWholesalePriceCents" SET NOT NULL;
COMMIT;
