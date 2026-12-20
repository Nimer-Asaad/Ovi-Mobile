import {Notify} from "./Notify";
import { repCatalogPrice } from "@/lib/rep-catalog-price";
import { RepPriceSwitch } from "./RepPrices";
import { CardCart } from "@/components/cart/CardCart";
import { productPanel } from "@/lib/product-panel";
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
  PUBLIC_PRODUCT_CARD_SELECT,
  PUBLIC_PRODUCT_DETAIL_SELECT,
  MERCHANT_PRODUCT_CARD_SELECT,
  SUPER_PRODUCT_CARD_SELECT,
  MERCHANT_PRODUCT_DETAIL_SELECT,
  SUPER_PRODUCT_DETAIL_SELECT,
} from "@/lib/catalog-queries";


interface ProductDetailPageProps {
  representative?: boolean;
  params: Promise<{ sku: string }>;
}

export default async function CatalogDetail({ params, representative = false }: ProductDetailPageProps) {
  const catalogPath = representative ? "/rep/products" as const : "/products" as const;
  const Content = representative ? "div" : "main";
  const { sku } = await params;

  const user = await getSession();
  const preference = representative ? await repCatalogPrice() : null;
  const priceMode = preference ? (preference.mode === "retail" ? "retail" : "wholesale") : await getStorefrontPriceMode(user);
  const cartEligibility = getCartEligibility(user);

  let product;
  try {
    product =
      priceMode !== "retail"
        ? await prisma.product.findFirst({
            where: { sku: sku.toUpperCase(), ...STOREFRONT_PRODUCT_WHERE },
            select: priceMode === "superWholesale" ? SUPER_PRODUCT_DETAIL_SELECT : preference?.mode === "both" ? { ...MERCHANT_PRODUCT_DETAIL_SELECT, retailPriceCents: true } : MERCHANT_PRODUCT_DETAIL_SELECT,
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

  const panel = productPanel(product, cartEligibility, preference?.mode === "both");
  const { title, categoryName, brandName, totalStock } = panel;

  const relatedProductsQuery = product.categoryId
    ? priceMode !== "retail"
      ? prisma.product.findMany({
          where: { ...STOREFRONT_PRODUCT_WHERE, categoryId: product.categoryId, id: { not: product.id } },
          select: priceMode === "superWholesale" ? SUPER_PRODUCT_CARD_SELECT : preference?.mode === "both" ? { ...MERCHANT_PRODUCT_CARD_SELECT, retailPriceCents: true } : MERCHANT_PRODUCT_CARD_SELECT,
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
    user && !representative ? isProductWishlisted(user.id, product.id) : Promise.resolve(false),
  ]);

  return (
    <div className={representative ? "min-w-0" : "flex min-h-screen flex-col"}>
      {!representative && <ProductViewTracker productId={product.id} />}
      {!representative && <Header activeCategory={product.category?.slug} />}

      <CardCart>
      <Content className="flex-1">
        <section className={representative ? "pb-8" : "mx-auto max-w-[1400px] px-3 py-4 sm:px-6 sm:py-6"}>
          {preference && <RepPriceSwitch preference={preference} />}
          <ProductBreadcrumbs catalogPath={catalogPath} category={product.category} productTitle={title} />

          <div className="mt-4 grid grid-cols-1 items-start gap-5 rounded-3xl border border-navy-soft bg-white p-3 shadow-card sm:p-6 lg:grid-cols-2 lg:gap-10 lg:p-8">
            <div className="min-w-0 lg:sticky lg:top-36"><ProductGallery images={product.images} name={title} /></div>

            <div className="flex min-w-0 flex-col gap-4">
              <ProductPurchasePanel {...panel} />
              {!representative && user?.role==="WHOLESALE_MERCHANT" && user.merchantStatus==="APPROVED" && !user.supportAdminId && totalStock===0 && <Notify key={product.id} id={product.id} publicKey={process.env.VAPID_PUBLIC_KEY||""}/>}
              {!representative && <WishlistButton productId={product.id} initialSaved={initialSaved} isAuthenticated={Boolean(user)} />}
            </div>
          </div>

          <div className="mt-6">
            <ProductInfoTabs
              description={product.descriptionAr ?? product.description}
              sku={product.sku}
              categoryName={categoryName}
              brandName={brandName}
              inStock={totalStock > 0}
            />
          </div>

          {relatedProducts.length > 0 && (
            <div className="mt-10 animate-fade-in">
              <h2 className="mb-6 text-xl font-semibold text-neutral-bg">منتجات ذات صلة</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                {relatedProducts.map((related) => (
                  <ProductCard catalogPath={catalogPath} key={related.id} product={related} cartEligibility={cartEligibility} />
                ))}
              </div>
            </div>
          )}
        </section>
      </Content>
      </CardCart>

      {!representative && <Footer />}
    </div>
  );
}
