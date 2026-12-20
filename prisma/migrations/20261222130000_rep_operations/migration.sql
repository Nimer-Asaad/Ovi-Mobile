-- CreateTable
CREATE TABLE "MerchantVisit" (
    "id" TEXT NOT NULL,
    "repId" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MerchantVisit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestockWatch" (
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextTry" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RestockWatch_pkey" PRIMARY KEY ("endpoint","productId")
);

-- CreateIndex
CREATE INDEX "MerchantVisit_repId_createdAt_idx" ON "MerchantVisit"("repId", "createdAt");

-- CreateIndex
CREATE INDEX "MerchantVisit_merchantId_idx" ON "MerchantVisit"("merchantId");

-- CreateIndex
CREATE INDEX "RestockWatch_userId_idx" ON "RestockWatch"("userId");

-- CreateIndex
CREATE INDEX "RestockWatch_productId_idx" ON "RestockWatch"("productId");

-- AddForeignKey
ALTER TABLE "MerchantVisit" ADD CONSTRAINT "MerchantVisit_repId_fkey" FOREIGN KEY ("repId") REFERENCES "sales_representatives"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantVisit" ADD CONSTRAINT "MerchantVisit_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestockWatch" ADD CONSTRAINT "RestockWatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestockWatch" ADD CONSTRAINT "RestockWatch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
