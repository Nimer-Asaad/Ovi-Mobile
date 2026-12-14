import type { CatalogPath } from "@/lib/product-filter-url";
import { CatalogLink } from "./CatalogLink";

export interface ProductBreadcrumbsProps {
  catalogPath?: CatalogPath;
  category: { name: string; nameAr: string | null; slug: string } | null;
  productTitle: string;
}

/** Breadcrumb trail for the product detail page — every segment either
 * links to a route that actually exists, or (the current product) renders
 * as plain text. Category only appears when the product actually has one. */
export function ProductBreadcrumbs({ catalogPath = "/products", category, productTitle }: ProductBreadcrumbsProps) {
  return (
    <nav aria-label="مسار التصفح" className="flex flex-wrap items-center gap-1.5 text-sm text-neutral-bg/50">
      <CatalogLink href={catalogPath === "/rep/products" ? "/rep" : "/"} className="transition-colors hover:text-gold-dark">
        الرئيسية
      </CatalogLink>
      <span aria-hidden="true">/</span>
      <CatalogLink href={catalogPath} className="transition-colors hover:text-gold-dark">
        المنتجات
      </CatalogLink>
      {category && (
        <>
          <span aria-hidden="true">/</span>
          <CatalogLink href={`${catalogPath}?category=${category.slug}`} className="transition-colors hover:text-gold-dark">
            {category.nameAr ?? category.name}
          </CatalogLink>
        </>
      )}
      <span aria-hidden="true">/</span>
      <span className="truncate text-neutral-bg/80">{productTitle}</span>
    </nav>
  );
}
