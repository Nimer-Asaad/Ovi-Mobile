import { getStorefrontPriceMode } from "@/lib/storefront-pricing";
import { STOREFRONT_PRODUCT_WHERE } from "@/lib/storefront-products";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ProductGallery } from "@/components/catalog/ProductGallery";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductBreadcrumbs } from "@/components/catalog/ProductBreadcrumbs";
import { ProductPurchasePanel } from "@/components/catalog/ProductPurchasePanel";
import { ProductInfoTabs } from "@/components/catalog/ProductInfoTabs";
import { ProductViewTracker } from "@/components/catalog/ProductViewTracker";
import { WishlistButton } from "@/components/wishlist/WishlistButton";
import { getSession } from "@/lib/auth/session";
import { getCartEligibility } from "@/lib/cart";
import { isProductWishlisted } from "@/lib/wishlist";
import {
  isWholesalePriced,
  readCatalogPriceCents,
  PUBLIC_PRODUCT_CARD_SELECT,
  PUBLIC_PRODUCT_DETAIL_SELECT,
  MERCHANT_PRODUCT_CARD_SELECT,
  SUPER_PRODUCT_CARD_SELECT,
  MERCHANT_PRODUCT_DETAIL_SELECT,
  SUPER_PRODUCT_DETAIL_SELECT,
} from "@/lib/catalog-queries";

// Queries live DB/session data on every request — force dynamic rendering
// explicitly so a future refactor can't accidentally make this eligible
// for build-time static generation (see DEPLOYMENT.md's Phase 29/31 notes
// on why build-time Prisma query bursts are risky).
export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ sku: string }>;
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { sku } = await params;

  const user = await getSession();
  const priceMode = await getStorefrontPriceMode(user);
  const cartEligibility = getCartEligibility(user);

  let product;
  try {
    product =
      priceMode !== "retail"
        ? await prisma.product.findFirst({
            where: { sku: sku.toUpperCase(), ...STOREFRONT_PRODUCT_WHERE },
            select: priceMode === "superWholesale" ? SUPER_PRODUCT_DETAIL_SELECT : MERCHANT_PRODUCT_DETAIL_SELECT,
          })
        : await prisma.product.findFirst({
            where: { sku: sku.toUpperCase(), ...STOREFRONT_PRODUCT_WHERE },
            select: PUBLIC_PRODUCT_DETAIL_SELECT,
          });
  } catch (err) {
    console.error("[products/[sku]] product query failed", {
      route: "/products/[sku]",
      sku,
      priceMode,
      message: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }

  if (!product) notFound();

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
  // Main is always enforced IMAGE on save, but this stays defensive since
  // the gallery's images list here is unfiltered (it also carries videos).
  const mainImageUrl = product.images.find((image) => image.mediaType === "IMAGE")?.url ?? null;
  const priceCents = readCatalogPriceCents(product);
  const isWholesale = isWholesalePriced(product);
  const title = product.nameAr ?? product.name;
  const categoryName = product.category?.nameAr ?? product.category?.name ?? null;
  const brandName = product.brand?.name ?? null;

  const relatedProductsQuery = product.categoryId
    ? priceMode !== "retail"
      ? prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE, categoryId: product.categoryId, id: { not: product.id } },
          select: priceMode === "superWholesale" ? SUPER_PRODUCT_CARD_SELECT : MERCHANT_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 4,
        })
      : prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE, categoryId: product.categoryId, id: { not: product.id } },
          select: PUBLIC_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 4,
        })
    : Promise.resolve([]);
  const [relatedProducts, initialSaved] = await Promise.all([
    relatedProductsQuery,
    user ? isProductWishlisted(user.id, product.id) : Promise.resolve(false),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <ProductViewTracker productId={product.id} />
      <Header />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-8">
          <ProductBreadcrumbs category={product.category} productTitle={title} />

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <ProductGallery images={product.images} name={title} />

            <div className="flex flex-col gap-4">
              <ProductPurchasePanel
                productId={product.id}
                title={title}
                sku={product.sku}
                categoryName={categoryName}
                brandName={brandName}
                priceCents={priceCents}
                isWholesale={isWholesale}
                isSuperWholesale={priceMode === "superWholesale"}
                isFeatured={product.isFeatured}
                totalStock={totalStock}
                colorOptions={colorOptions}
                variantMode={product.variantMode}
                variantAllocationStatus={product.variantAllocationStatus}
                variants={variants}
                inventoryTrackingMode={product.inventoryTrackingMode}
                deviceColorVariants={deviceColorVariants}
                cartEligibility={cartEligibility}
                imageUrl={mainImageUrl}
              />
              <WishlistButton productId={product.id} initialSaved={initialSaved} isAuthenticated={Boolean(user)} />
            </div>
          </div>

          <div className="mt-10">
            <ProductInfoTabs
              description={product.descriptionAr ?? product.description}
              sku={product.sku}
              categoryName={categoryName}
              brandName={brandName}
              inStock={totalStock > 0}
            />
          </div>

          {relatedProducts.length > 0 && (
            <div className="mt-16 animate-fade-in">
              <h2 className="mb-6 text-xl font-semibold text-neutral-bg">منتجات ذات صلة</h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {relatedProducts.map((related) => (
                  <ProductCard key={related.id} product={related} cartEligibility={cartEligibility} />
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
