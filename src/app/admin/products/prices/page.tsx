import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { PriceEditor } from "./PriceEditor";
export default async function Prices() {
  await requireRole([ROLES.ADMIN]);
  const rows = await prisma.product.findMany({
    orderBy: { sku: "asc" },
    select: {
      id: true,
      sku: true,
      name: true,
      nameAr: true,
      category: { select: { name: true, nameAr: true } },
      retailPriceCents: true,
      wholesalePriceCents: true,
      superWholesalePriceCents: true,
    },
  });
  return (
    <PriceEditor
      rows={rows.map(({ nameAr, name, sku, category, ...r }) => ({
        ...r,
        label: sku + " · " + (nameAr || name),
        category: category?.nameAr || category?.name || "بدون قسم",
      }))}
    />
  );
}
