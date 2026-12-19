import { RepRetailPrice } from "./RepPrices";
import type { CatalogPath } from "@/lib/product-filter-url";
import { CatalogLink } from "./CatalogLink";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { CardActions } from "./CardActions";
import { formatCurrencyFromCents } from "@/lib/utils";
import { isWholesalePriced, readCatalogPriceCents } from "@/lib/catalog-queries";
import { LOW_STOCK_THRESHOLD, NEW_PRODUCT_DAYS } from "@/lib/constants";
import type { PublicProductCard, MerchantProductCard } from "@/lib/catalog-queries";
import type { CartEligibility } from "@/lib/cart";

interface ProductCardProps {
  catalogPath?: CatalogPath;
  product: PublicProductCard | MerchantProductCard;
  /** Defaults to "ineligible" so forgotten role checks never expose cart UI. */
  cartEligibility?: CartEligibility;
  catalog?: boolean;
}

interface ProductStatusBadge {
  label: string;
  variant: BadgeVariant;
  className: string;
}

const NEW_PRODUCT_WINDOW_MS = NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000;

/** One premium storefront card shared by homepage, catalog, and related products.
 * Pricing and stock are read only from the caller's role-aware Prisma select. */
export function ProductCard({ catalogPath = "/products", product, catalog = false, cartEligibility = "ineligible" }: ProductCardProps) {
  const priceCents = readCatalogPriceCents(product);
  const isWholesale = isWholesalePriced(product);
  const totalStock = product.inventoryItems.reduce((sum, item) => sum + item.quantity, 0);
  const variantPending = product.variantMode === "PHONE_COMPATIBILITY" && product.variantAllocationStatus !== "READY";
  const requiresOptions = product.variantMode === "PHONE_COMPATIBILITY" || product.inventoryTrackingMode === "DEVICE_MODEL_COLOR" || product.colorOptions.length > 0;
  const isOutOfStock = totalStock === 0 || variantPending;
  const isLowStock = totalStock > 0 && totalStock < LOW_STOCK_THRESHOLD;
  const productAgeMs = Date.now() - product.createdAt.getTime();
  const isNew = productAgeMs >= 0 && productAgeMs <= NEW_PRODUCT_WINDOW_MS;

  const statusBadges: ProductStatusBadge[] = [];
  if (isOutOfStock) {
    statusBadges.push({ label: "غير متوفر", variant: "danger", className: "border-rose-200 bg-white/95 text-rose-700" });
  } else if (isLowStock) {
    statusBadges.push({ label: "كمية محدودة", variant: "warning", className: "border-amber-200 bg-white/95 text-amber-700" });
  }
  if (isNew) {
    statusBadges.push({ label: "جديد", variant: "gold", className: "border-gold-champagne/50 bg-white/95 text-gold-dark" });
  }
  if (product.isFeatured) {
    statusBadges.push({ label: "مميز", variant: "gold", className: "border-gold-champagne/50 bg-navy-deep/90 text-gold-light" });
  }

  const visibleBadges = statusBadges.slice(0, 2);
  const productTitle = product.nameAr ?? product.name;

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden rounded-[1.35rem] border-navy-soft/80 bg-white/90 p-0 shadow-[0_10px_32px_-24px_rgba(6,20,37,0.48)] transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold-champagne/55 hover:shadow-[0_22px_48px_-27px_rgba(6,20,37,0.5)] focus-within:border-gold-champagne/70 focus-within:shadow-[0_22px_48px_-27px_rgba(6,20,37,0.5)]">
      <CardActions catalogPath={catalogPath} id={product.id} sku={product.sku} title={productTitle} images={product.images}
        eligibility={cartEligibility} options={requiresOptions} unavailable={isOutOfStock} catalog={catalog}>
          {visibleBadges.length > 0 && (
            <div className="pointer-events-none absolute start-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1.5" aria-label="حالة المنتج">
              {visibleBadges.map((badge) => (
                <Badge key={badge.label} variant={badge.variant} className={`shadow-sm backdrop-blur-sm ${badge.className}`}>
                  {badge.label}
                </Badge>
              ))}
            </div>
          )}

      </CardActions>
      <CatalogLink href={`${catalogPath}/${encodeURIComponent(product.sku)}`} className="flex flex-1 flex-col" aria-label={`عرض ${productTitle}`}>
        <div className="flex flex-1 flex-col px-3 pb-3 pt-3 sm:px-4 sm:pt-4">
          {catalog ? (
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold">
              <bdi className="truncate text-cyan-800">{product.brand?.name ?? product.category?.nameAr ?? product.category?.name}</bdi>
              <bdi className="font-sans text-[11px] text-slate-500">{product.sku}</bdi>
            </div>
          ) : (product.brand || product.category) && (
            <p className="mb-1.5 line-clamp-1 text-[11px] font-semibold tracking-wide text-gold-dark/75">
              {[product.brand?.name, product.category?.nameAr ?? product.category?.name].filter(Boolean).join(" · ")}
            </p>
          )}
          <CardTitle className="line-clamp-2 min-h-10 text-sm font-bold leading-5 sm:text-base sm:leading-6"><bdi>{productTitle}</bdi></CardTitle>
          {!catalog && (product.descriptionAr || product.description) && (
            <p className="mt-1 hidden text-sm leading-5 text-neutral-bg/60 sm:line-clamp-2">
              {product.descriptionAr ?? product.description}
            </p>
          )}

          <div className={catalog ? "mt-auto flex flex-wrap items-center justify-between gap-1.5 border-t border-navy-soft pt-3" : "mt-auto border-t border-navy-soft/70 pt-2"}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-gold-dark sm:text-xl">
                {formatCurrencyFromCents(priceCents)}
              </span>
              <Badge variant={isWholesale ? "gold" : "neutral"}>{"superWholesalePriceCents" in product ? "سعر جملة الجملة" : isWholesale ? "سعر الجملة" : "سعر المفرق"}</Badge>
              {catalogPath === "/rep/products" && "wholesalePriceCents" in product && "retailPriceCents" in product && typeof product.retailPriceCents === "number" && <RepRetailPrice cents={product.retailPriceCents} />}
            </div>
            <p className={`${catalog ? "" : "mt-2"} flex items-center gap-1.5 text-xs font-medium ${isOutOfStock ? "text-rose-700" : isLowStock ? "text-amber-700" : "text-emerald-700"}`}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              {isOutOfStock ? "غير متوفر حاليًا" : isLowStock ? "كمية محدودة" : "متوفر"}
            </p>
          </div>
        </div>
      </CatalogLink>
    </Card>
  );
}
