import type { CatalogPath } from "@/lib/product-filter-url";
import { CatalogLink } from "./CatalogLink";
import { buildProductsUrl, type ProductSort } from "@/lib/product-filter-url";
import { cn } from "@/lib/utils";
import type { StorefrontCategory, StorefrontBrand } from "@/lib/catalog-queries";

export interface ProductFiltersProps {
  catalogPath?: CatalogPath;
  categories: StorefrontCategory[];
  brands: StorefrontBrand[];
  query?: string;
  activeCategory?: string;
  activeBrand?: string;
  sort: ProductSort;
  inStock: boolean;
  isNew: boolean;
  minPrice?: string;
  maxPrice?: string;
}

function FilterPill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <CatalogLink href={href} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-dark", active ? "border-gold-champagne bg-gold-champagne/10 text-gold-dark" : "border-navy-soft text-neutral-bg/70 hover:border-gold-champagne/50 hover:text-neutral-bg")}>
      {children}
    </CatalogLink>
  );
}

export function ProductFilters({ catalogPath = "/products", categories, brands, query, activeCategory, activeBrand, sort, inStock, isNew, minPrice, maxPrice }: ProductFiltersProps) {
  const shared = { catalogPath, q: query, category: activeCategory, brand: activeBrand, sort, inStock, isNew, minPrice, maxPrice };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-neutral-bg">القسم</h3>
        <div className="flex flex-wrap gap-2">
          <FilterPill href={buildProductsUrl({ ...shared, category: undefined })} active={!activeCategory}>كل الأقسام</FilterPill>
          {categories.map((category) => (
            <FilterPill key={category.slug} href={buildProductsUrl({ ...shared, category: category.slug })} active={activeCategory === category.slug}>
              {category.nameAr ?? category.name}
            </FilterPill>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-neutral-bg">العلامة التجارية</h3>
        <div className="flex flex-wrap gap-2">
          <FilterPill href={buildProductsUrl({ ...shared, brand: undefined })} active={!activeBrand}>كل العلامات</FilterPill>
          {brands.map((brand) => (
            <FilterPill key={brand.slug} href={buildProductsUrl({ ...shared, brand: brand.slug })} active={activeBrand === brand.slug}>
              {brand.name}
            </FilterPill>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-neutral-bg">التوفر</h3>
        <div className="flex flex-wrap gap-2">
          <FilterPill href={buildProductsUrl({ ...shared, inStock: !inStock })} active={inStock}>متوفر فقط</FilterPill>
          <FilterPill href={buildProductsUrl({ ...shared, isNew: !isNew })} active={isNew}>وصل حديثًا</FilterPill>
        </div>
      </div>
    </div>
  );
}
