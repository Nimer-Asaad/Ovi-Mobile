import { CardCart } from "@/components/cart/CardCart";
import { getStorefrontPriceMode } from "@/lib/storefront-pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryIcon } from "@/components/storefront/CategoryIcon";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { LinkButton } from "@/components/ui/LinkButton";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductSearchBar } from "@/components/catalog/ProductSearchBar";
import { ProductFilters } from "@/components/catalog/ProductFilters";
import { ProductSortSelect } from "@/components/catalog/ProductSortSelect";
import { ActiveFilterChips } from "@/components/catalog/ActiveFilterChips";
import { MobileFilterDrawer } from "@/components/catalog/MobileFilterDrawer";
import { Pagination } from "@/components/catalog/Pagination";
import { PriceRangeFilter } from "@/components/catalog/PriceRangeFilter";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSession } from "@/lib/auth/session";
import { getCartEligibility } from "@/lib/cart";
import {
  getActiveCategories,
  getActiveBrands,
  PUBLIC_PRODUCT_CARD_SELECT,
  MERCHANT_PRODUCT_CARD_SELECT,
  SUPER_PRODUCT_CARD_SELECT,
} from "@/lib/catalog-queries";
import {
  buildProductOrderBy,
  buildProductWhere,
  parseCatalogSearchParams,
  type RawCatalogSearchParams,
} from "@/lib/catalog-filters";
import { buildProductsUrl, PRODUCT_SORT_OPTIONS } from "@/lib/product-filter-url";

export const dynamic = "force-dynamic";
const PRODUCTS_PAGE_SIZE = 24;

interface ProductsPageProps {
  searchParams: Promise<RawCatalogSearchParams>;
}

export async function generateMetadata({ searchParams }: ProductsPageProps): Promise<Metadata> {
  const params = parseCatalogSearchParams(await searchParams);
  const isDefaultSort = params.sort === PRODUCT_SORT_OPTIONS.LATEST;
  const hasPriceFilter = params.minPriceCents !== undefined || params.maxPriceCents !== undefined;
  const categoryContext = Boolean(params.category && !params.brand);
  const brandContext = Boolean(params.brand && !params.category);

  let title = "المنتجات | Ovi Mobile";
  let validSingleFilter = false;
  let validCanonicalContext = false;
  if (categoryContext) {
    const category = await prisma.category.findFirst({ where: { slug: params.category, isActive: true }, select: { name: true, nameAr: true } });
    if (category) {
      title = `${category.nameAr ?? category.name} | Ovi Mobile`;
      validCanonicalContext = true;
      validSingleFilter = !params.q && !params.inStock && !params.isNew && !hasPriceFilter && isDefaultSort;
    }
  } else if (brandContext) {
    const brand = await prisma.brand.findFirst({ where: { slug: params.brand, isActive: true }, select: { name: true } });
    if (brand) {
      title = `${brand.name} | Ovi Mobile`;
      validCanonicalContext = true;
      validSingleFilter = !params.q && !params.inStock && !params.isNew && !hasPriceFilter && isDefaultSort;
    }
  }

  const isPlainCatalog = !params.q && !params.category && !params.brand && !params.inStock && !params.isNew && !hasPriceFilter && isDefaultSort;
  const noindex = params.page > 1 || Boolean(params.q) || hasPriceFilter || (!isPlainCatalog && !validSingleFilter);
  const canonical = validCanonicalContext
    ? buildProductsUrl({ category: params.category, brand: params.brand })
    : "/products";

  return {
    title,
    description: "تصفح إكسسوارات ومستلزمات الموبايل المتوفرة لدى Ovi Mobile.",
    alternates: { canonical },
    robots: { index: !noindex, follow: true },
  };
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const rawParams = await searchParams;
  const params = parseCatalogSearchParams(rawParams);
  const rawMinPrice = (Array.isArray(rawParams.minPrice) ? rawParams.minPrice[0] : rawParams.minPrice)?.trim() || undefined;
  const rawMaxPrice = (Array.isArray(rawParams.maxPrice) ? rawParams.maxPrice[0] : rawParams.maxPrice)?.trim() || undefined;
  if (rawMinPrice !== params.minPrice || rawMaxPrice !== params.maxPrice) {
    redirect(buildProductsUrl({ ...params, page: params.page }));
  }
  const user = await getSession();
  const priceMode = await getStorefrontPriceMode(user);
  const priceField = priceMode === "superWholesale" ? "superWholesalePriceCents" : priceMode === "wholesale" ? "wholesalePriceCents" : "retailPriceCents";
  const where = buildProductWhere(params, priceField);
  const totalCount = await prisma.product.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / PRODUCTS_PAGE_SIZE));
  const effectivePage = Math.min(params.page, totalPages);

  if (effectivePage !== params.page) {
    redirect(buildProductsUrl({ ...params, page: effectivePage }));
  }

  const cartEligibility = getCartEligibility(user);
  const skip = (effectivePage - 1) * PRODUCTS_PAGE_SIZE;

  const [products, activeCategory, activeBrand, categories, brands] = await Promise.all([
    priceMode !== "retail"
      ? prisma.product.findMany({
          where,
          select: priceMode === "superWholesale" ? SUPER_PRODUCT_CARD_SELECT : MERCHANT_PRODUCT_CARD_SELECT,
          orderBy: buildProductOrderBy(params.sort, priceField),
          skip,
          take: PRODUCTS_PAGE_SIZE,
        })
      : prisma.product.findMany({
          where,
          select: PUBLIC_PRODUCT_CARD_SELECT,
          orderBy: buildProductOrderBy(params.sort, priceField),
          skip,
          take: PRODUCTS_PAGE_SIZE,
        }),
    params.category ? prisma.category.findUnique({ where: { slug: params.category } }) : null,
    params.brand ? prisma.brand.findUnique({ where: { slug: params.brand } }) : null,
    getActiveCategories(),
    getActiveBrands(),
  ]);

  const hasPriceFilter = params.minPriceCents !== undefined || params.maxPriceCents !== undefined;
  const hasRestrictiveFilters = Boolean(params.q || params.category || params.brand || params.inStock || params.isNew || hasPriceFilter);
  const activeFilterCount = [params.q, params.category, params.brand, params.inStock, params.isNew, hasPriceFilter].filter(Boolean).length;
  const title = activeCategory?.nameAr || activeCategory?.name || activeBrand?.name || (params.q ? "نتائج البحث" : "كل المنتجات");
  const showChips = Boolean(params.q || params.inStock || params.isNew || hasPriceFilter || (params.category && params.brand));
  const countLabel = totalCount === 1 ? "منتج واحد" : totalCount === 2 ? "منتجان" : totalCount >= 3 && totalCount <= 10 ? totalCount + " منتجات" : totalCount + " منتج";
  const filterProps = {
    categories,
    brands,
    query: params.q,
    activeCategory: params.category,
    activeBrand: params.brand,
    sort: params.sort,
    inStock: params.inStock,
    isNew: params.isNew,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
  };
  const urlFilters = {
    q: params.q,
    category: params.category,
    brand: params.brand,
    sort: params.sort,
    inStock: params.inStock,
    isNew: params.isNew,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header activeCategory={params.category} />
      <CardCart>
      <main className="flex-1">
        <section className="mx-auto max-w-[1520px] px-3 pb-10 pt-4 sm:px-6 sm:pt-6">
          <nav aria-label="مسار التصفح" className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500 sm:mb-4">
            <Link className="hover:text-gold-dark" href="/">الرئيسية</Link>
            <span aria-hidden="true">/</span>
            {activeCategory || activeBrand || params.q ? (
              <Link className="hover:text-gold-dark" href="/products">كل المنتجات</Link>
            ) : <span aria-current="page">كل المنتجات</span>}
          </nav>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold-champagne/10 text-cyan-800 sm:h-12 sm:w-12">
                <CategoryIcon slug={params.category ?? "all-products"} className="h-6 w-6 sm:h-7 sm:w-7" />
              </span>
              <h1 className="text-xl font-extrabold text-neutral-bg sm:text-2xl lg:text-3xl">{title}</h1>
              <span className="whitespace-nowrap border-s border-slate-300 ps-3 text-sm font-semibold text-slate-600">{countLabel}</span>
            </div>
            <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
              <MobileFilterDrawer activeFilterCount={activeFilterCount}>
                <div className="flex flex-col gap-5">
                  <ProductSearchBar {...urlFilters} query={params.q} />
                  <PriceRangeFilter idPrefix="catalog-price" {...urlFilters} query={params.q} />
                  <ProductFilters {...filterProps} />
                </div>
              </MobileFilterDrawer>
              <ProductSortSelect {...urlFilters} query={params.q} />
            </div>
          </div>
          {showChips && (
            <div className="mt-3">
              <ActiveFilterChips
                query={params.q}
                category={params.category ? { slug: params.category, label: activeCategory ? activeCategory.nameAr ?? activeCategory.name : params.category } : undefined}
                brand={params.brand ? { slug: params.brand, label: activeBrand?.name ?? params.brand } : undefined}
                sort={params.sort}
                inStock={params.inStock}
                isNew={params.isNew}
                minPrice={params.minPrice}
                maxPrice={params.maxPrice}
                minPriceCents={params.minPriceCents}
                maxPriceCents={params.maxPriceCents}
              />
            </div>
          )}

          {products.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                title={hasRestrictiveFilters ? "لا توجد منتجات مطابقة" : "لا توجد منتجات متاحة حاليًا"}
                message={hasRestrictiveFilters ? "لم نجد منتجات تطابق البحث أو الفلاتر الحالية. جرّب تعديلها أو مسحها." : "سيتم عرض المنتجات هنا عند توفرها."}
                action={hasRestrictiveFilters && <LinkButton href="/products" variant="outline">مسح الفلاتر</LinkButton>}
              />
            </div>
          ) : (
            <>
              <div className={`mt-5 grid animate-fade-in grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:mt-6 ${products.length === 3 ? "" : "lg:grid-cols-4 xl:grid-cols-5"}`}>
                {products.map((product) => <ProductCard catalog key={product.id} product={product} cartEligibility={cartEligibility} />)}
              </div>
              <Pagination currentPage={effectivePage} totalPages={totalPages} filters={urlFilters} />
            </>
          )}
        </section>
      </main>
      </CardCart>
      <Footer />
    </div>
  );
}
