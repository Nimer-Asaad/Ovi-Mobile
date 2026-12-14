import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import CatalogListing from "@/components/catalog/CatalogListing";
import type { RawCatalogSearchParams } from "@/lib/catalog-filters";

export const dynamic = "force-dynamic";

interface ProductsPageProps {
  searchParams: Promise<RawCatalogSearchParams>;
}

export default async function Page({ searchParams }: ProductsPageProps) {
  await requireEffectiveRepresentative();
  return <CatalogListing searchParams={searchParams} representative />;
}
