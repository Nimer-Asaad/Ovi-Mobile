import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { parseCatalogSearchParams, type RawCatalogSearchParams } from "@/lib/catalog-filters";
import { buildProductsUrl, PRODUCT_SORT_OPTIONS } from "@/lib/product-filter-url";
import CatalogListing from "@/components/catalog/CatalogListing";

export const dynamic = "force-dynamic";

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

export default function Page({ searchParams }: ProductsPageProps) {
  return <CatalogListing searchParams={searchParams} />;
}
