import CatalogDetail from "@/components/catalog/CatalogDetail";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ sku: string }>;
}

export default function Page({ params }: ProductDetailPageProps) {
  return <CatalogDetail params={params} />;
}
