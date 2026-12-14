import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { PageHeader } from "@/components/ui/PageHeader";
import { LinkButton } from "@/components/ui/LinkButton";
import { PriceList } from "./PriceList";

export default async function PricesPage() {
  await requireRole([ROLES.ADMIN]);
  const products = await prisma.product.findMany({
    select: { id: true, name: true, nameAr: true, sku: true, wholesalePriceCents: true, superWholesalePriceCents: true },
    orderBy: { sku: "asc" },
  });
  return (
    <div className="space-y-5">
      <PageHeader title="أسعار جملة الجملة" subtitle="عدّل أكثر من منتج ثم احفظ التغييرات دفعة واحدة."
        actions={<LinkButton variant="outline" href="/admin/super-wholesale">حسابات التجّار</LinkButton>} />
      <PriceList products={products} />
    </div>
  );
}
