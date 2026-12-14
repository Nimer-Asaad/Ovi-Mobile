"use client";

import type { CatalogPath } from "@/lib/product-filter-url";
import { useRouter } from "next/navigation";
import { buildProductsUrl, PRODUCT_SORT_LABELS, type ProductSort } from "@/lib/product-filter-url";

export interface ProductSortSelectProps {
  catalogPath?: CatalogPath;
  sort: ProductSort;
  query?: string;
  category?: string;
  brand?: string;
  inStock: boolean;
  isNew: boolean;
  minPrice?: string;
  maxPrice?: string;
}

export function ProductSortSelect({ catalogPath = "/products", sort, query, category, brand, inStock, isNew, minPrice, maxPrice }: ProductSortSelectProps) {
  const router = useRouter();
  return (
    <div className="relative min-w-0 flex-1 sm:w-56">
      <label htmlFor="product-sort" className="sr-only">الترتيب</label>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500">
        <path d="M7 21V3L3 7m4-4 4 4m6-4v18l-4-4m4 4 4-4" />
      </svg>
      <select id="product-sort" value={sort} onChange={(event) => {
        const url = buildProductsUrl({ catalogPath, q: query, category, brand, sort: event.target.value, inStock, isNew, minPrice, maxPrice });
        if (catalogPath === "/rep/products") window.location.assign(url);
        else router.push(url);
      }} className="h-11 w-full cursor-pointer rounded-card border border-navy-soft bg-white pe-2 ps-9 text-xs font-semibold text-neutral-bg sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-champagne">
        {Object.entries(PRODUCT_SORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
  );
}
