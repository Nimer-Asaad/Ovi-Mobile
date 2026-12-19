import "server-only";
import { isWholesalePriced, readCatalogPriceCents, type PublicProductDetail, type MerchantProductDetail, SUPER_PRODUCT_DETAIL_SELECT } from "@/lib/catalog-queries";
import type { Prisma } from "@prisma/client";
import type { CartEligibility } from "@/lib/cart";
import type { ProductPurchasePanelProps } from "@/components/catalog/ProductPurchasePanel";

type Product = PublicProductDetail | MerchantProductDetail | Prisma.ProductGetPayload<{ select: typeof SUPER_PRODUCT_DETAIL_SELECT }>;

export function productPanel(product: Product, cartEligibility: CartEligibility, showRepPrices = false): ProductPurchasePanelProps {
  const plainTotalStock = product.inventoryItems.filter((item) => !item.variantId && !item.deviceColorVariantId).reduce((sum, item) => sum + item.quantity, 0);
  // Colors carry no stock — they're a pure preference pick-list, never a
  // stock dimension (see the InventoryItem doc comment in schema.prisma).
  const colorOptions = product.colorOptions.map((option) => ({
    id: option.color.id,
    name: option.color.name,
    nameAr: option.color.nameAr,
    hexCode: option.color.hexCode,
  }));
  // Purchasable options only: `isActive` (manual admin control, already
  // filtered by the `variants`/`deviceColorVariants` query select) AND
  // in-stock. Quantity reaching zero never touches `isActive` itself — a
  // combination/variant just stops being offered here until restocked, and
  // reappears on its own the moment its quantity goes back above zero.
  // ProductPurchasePanel derives its brand/model(/color) picker lists from
  // these arrays, so filtering here cascades: a model with every color at
  // zero stock drops out entirely, while a model with at least one
  // in-stock color still shows (with only that color offered).
  const variants = product.variants
    .map((variant) => ({
      id: variant.id,
      variantCode: variant.variantCode,
      stock: variant.inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
      brand: variant.phoneModel.phoneBrand,
      model: { id: variant.phoneModel.id, name: variant.phoneModel.name, nameAr: variant.phoneModel.nameAr },
    }))
    .filter((variant) => variant.stock > 0);
  const deviceColorVariants = product.deviceColorVariants
    .map((combo) => ({
      id: combo.id,
      stock: combo.inventoryItems.reduce((sum, item) => sum + item.quantity, 0),
      brand: combo.phoneModel.phoneBrand,
      model: { id: combo.phoneModel.id, name: combo.phoneModel.name, nameAr: combo.phoneModel.nameAr },
      color: combo.color,
    }))
    .filter((combo) => combo.stock > 0);
  const totalStock = product.variantMode === "PHONE_COMPATIBILITY"
    ? product.variantAllocationStatus === "READY" ? variants.reduce((sum, variant) => sum + variant.stock, 0) : 0
    : product.inventoryTrackingMode === "DEVICE_MODEL_COLOR"
      ? deviceColorVariants.reduce((sum, combo) => sum + combo.stock, 0)
      : plainTotalStock;
  const priceCents = readCatalogPriceCents(product);
  const isWholesale = isWholesalePriced(product);
  const title = product.nameAr ?? product.name;
  const categoryName = product.category?.nameAr ?? product.category?.name ?? null;
  const brandName = product.brand?.name ?? null;

  return {
    ...(showRepPrices && "wholesalePriceCents" in product && "retailPriceCents" in product && typeof product.retailPriceCents === "number" ? { repRetailCents: product.retailPriceCents } : {}),
    productId: product.id, title, sku: product.sku, categoryName, brandName, priceCents, isWholesale,
    isSuperWholesale: "superWholesalePriceCents" in product, isFeatured: product.isFeatured, totalStock,
    colorOptions, variantMode: product.variantMode, variantAllocationStatus: product.variantAllocationStatus,
    variants, inventoryTrackingMode: product.inventoryTrackingMode, deviceColorVariants, cartEligibility,
    description: product.descriptionAr || product.description,
  };
}
