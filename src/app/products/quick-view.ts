"use server";

import { repCatalogPrice } from "@/lib/rep-catalog-price";
import { getSession } from "@/lib/auth/session";
import { getCartEligibility } from "@/lib/cart";
import { MERCHANT_PRODUCT_DETAIL_SELECT, PUBLIC_PRODUCT_DETAIL_SELECT, SUPER_PRODUCT_DETAIL_SELECT } from "@/lib/catalog-queries";
import { prisma } from "@/lib/prisma";
import { productPanel } from "@/lib/product-panel";
import { getStorefrontPriceMode } from "@/lib/storefront-pricing";
import { STOREFRONT_PRODUCT_WHERE } from "@/lib/storefront-products";

export async function getQuickProduct(id: string, representative = false) {
  if (typeof id !== "string" || !id || id.length > 100) return null;
  const user = await getSession();
  const preference = representative ? await repCatalogPrice() : null;
  const mode = preference ? (preference.mode === "retail" ? "retail" : "wholesale") : await getStorefrontPriceMode(user);
  const where = { id, ...STOREFRONT_PRODUCT_WHERE };
  const product = mode === "retail"
    ? await prisma.product.findFirst({ where, select: PUBLIC_PRODUCT_DETAIL_SELECT })
    : await prisma.product.findFirst({ where, select: mode === "superWholesale" ? SUPER_PRODUCT_DETAIL_SELECT : preference?.mode === "both" ? { ...MERCHANT_PRODUCT_DETAIL_SELECT, retailPriceCents: true } : MERCHANT_PRODUCT_DETAIL_SELECT });
  if (!product) return null;
  return {
    panel: productPanel(product, getCartEligibility(user), preference?.mode === "both"),
    images: product.images,
  };
}
