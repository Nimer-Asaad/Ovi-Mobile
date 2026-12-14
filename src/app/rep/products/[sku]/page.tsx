import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import CatalogDetail from "@/components/catalog/CatalogDetail";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ sku: string }>;
}

export default async function Page({ params }: ProductDetailPageProps) {
  await requireEffectiveRepresentative();
  return <CatalogDetail params={params} representative />;
}
