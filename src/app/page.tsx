import { CardCart } from "@/components/cart/CardCart";
import { getStorefrontPriceMode } from "@/lib/storefront-pricing";
import { STOREFRONT_PRODUCT_WHERE } from "@/lib/storefront-products";
import { ProductShelves } from "@/components/storefront/ProductShelves";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { getCartEligibility, getCartItemCount } from "@/lib/cart";
import {
  readCatalogPriceCents,
  getActiveCategories,
  getActiveBrands,
  PUBLIC_PRODUCT_CARD_SELECT,
  MERCHANT_PRODUCT_CARD_SELECT,
  SUPER_PRODUCT_CARD_SELECT,
} from "@/lib/catalog-queries";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ProductCard } from "@/components/catalog/ProductCard";
import { HeroBanner } from "@/components/storefront/HeroBanner";
import { CategoryStrip } from "@/components/storefront/CategoryStrip";
import { BrandShowcase } from "@/components/storefront/BrandShowcase";
import { TrustStrip } from "@/components/storefront/TrustStrip";
import { StorefrontSection } from "@/components/storefront/StorefrontSection";
import { PromotionalBanner } from "@/components/storefront/PromotionalBanner";
import { CollectionsGrid } from "@/components/storefront/CollectionsGrid";
import { getHomepageCollections } from "@/lib/homepage-queries";
import { RecentlyViewedSection } from "@/components/storefront/RecentlyViewedSection";
import { ContinueShoppingCard } from "@/components/storefront/ContinueShoppingCard";

// Queries live DB/session data on every request — force dynamic rendering
// explicitly so a future refactor can't accidentally make this eligible
// for build-time static generation (see DEPLOYMENT.md's Phase 29/31 notes
// on why build-time Prisma query bursts are risky).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSession();
  const priceMode = await getStorefrontPriceMode(user);
  const cartEligibility = getCartEligibility(user);


  const [categories, brands, featuredProducts, newArrivals, collections, cartItemCount, sliderProducts] = await Promise.all([
    getActiveCategories(),
    getActiveBrands(),
    priceMode !== "retail"
      ? prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE, isFeatured: true },
          select: priceMode === "superWholesale" ? SUPER_PRODUCT_CARD_SELECT : MERCHANT_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE, isFeatured: true },
          select: PUBLIC_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
    priceMode !== "retail"
      ? prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE },
          select: priceMode === "superWholesale" ? SUPER_PRODUCT_CARD_SELECT : MERCHANT_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE },
          select: PUBLIC_PRODUCT_CARD_SELECT,
          orderBy: { createdAt: "desc" },
          take: 10,
        }),
    getHomepageCollections(),
    user && cartEligibility === "eligible" ? getCartItemCount(user.id) : Promise.resolve(0),
    prisma.product.findMany({
      where: { ...STOREFRONT_PRODUCT_WHERE, showInSlider: true, images: { some: { mediaType: "IMAGE" } } },
      select: {
        sku: true, name: true, nameAr: true,
        retailPriceCents: priceMode === "retail",
        wholesalePriceCents: priceMode === "wholesale",
        superWholesalePriceCents: priceMode === "superWholesale",
        images: {
          where: { mediaType: "IMAGE" }, select: { url: true },
          orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }], take: 3,
        },
      },
      orderBy: [{ createdAt: "desc" }, { sku: "asc" }],
    }),
  ]);

  const slides = sliderProducts.map((p) => ({
    sku: p.sku, title: p.nameAr || p.name, price: readCatalogPriceCents(p), images: p.images.map((image) => image.url),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <CardCart>
      <main className="flex-1">
        <HeroBanner slides={slides} mode={priceMode} />
        <ProductShelves
          latest={newArrivals.length ? newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} cartEligibility={cartEligibility} />
          )) : null}
          featured={featuredProducts.length ? featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} cartEligibility={cartEligibility} />
          )) : null}
        />

        <ContinueShoppingCard cartItemCount={cartItemCount} />
        <StorefrontSection title="تسوّق حسب القسم">
          <CategoryStrip categories={categories} variant="cards" />
        </StorefrontSection>

        {collections.length > 0 && (
          <StorefrontSection
            title="مجموعات مختارة"
            subtitle="وجهات سريعة إلى مجموعات متوفرة حاليًا في متجر Ovi Mobile"
          >
            <CollectionsGrid collections={collections} />
          </StorefrontSection>
        )}

        <RecentlyViewedSection key={priceMode} priceMode={priceMode} cartEligibility={cartEligibility} />

        <StorefrontSection>
          <PromotionalBanner />
        </StorefrontSection>

        <StorefrontSection>
          <TrustStrip />
        </StorefrontSection>

        <StorefrontSection
          title="علامات نثق بها"
          subtitle="اكتشف منتجاتك المفضلة من علامات تجارية موثوقة"
          className="overflow-hidden border-y border-navy-soft bg-navy-surface"
        >
          <BrandShowcase brands={brands} />
        </StorefrontSection>
      </main>
      </CardCart>

      <Footer />
    </div>
  );
}
