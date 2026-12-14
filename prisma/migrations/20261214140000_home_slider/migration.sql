BEGIN;
ALTER TABLE "products" ADD COLUMN "showInSlider" BOOLEAN NOT NULL DEFAULT false;
UPDATE "products" SET "showInSlider" = true WHERE "isFeatured" AND "isActive" AND "isStorefrontVisible";
COMMIT;
