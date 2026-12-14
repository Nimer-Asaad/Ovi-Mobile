import { requireRole } from "@/lib/auth/guards";
import { MERCHANT_STATUSES, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { LinkButton } from "@/components/ui/LinkButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { Accounts } from "./Accounts";

export default async function SuperWholesalePage() {
  await requireRole([ROLES.ADMIN]);
  const merchants = await prisma.merchant.findMany({
    where: { OR: [{ isSuperWholesale: true }, { status: MERCHANT_STATUSES.APPROVED,
      OR: [{ userId: null }, { user: { role: ROLES.WHOLESALE_MERCHANT, isActive: true } }] }] },
    select: { id: true, businessName: true, contactPhone: true, isSuperWholesale: true, status: true,
      user: { select: { email: true, isActive: true } } },
    orderBy: { businessName: "asc" },
  });
  return (
    <div className="space-y-6">
      <PageHeader title="جملة الجملة" subtitle="إدارة الحسابات والأسعار الخاصة بالتجّار المعتمدين"
        actions={<LinkButton href="/admin/super-wholesale/prices">تعديل أسعار المنتجات</LinkButton>} />
      <Accounts merchants={merchants} />
    </div>
  );
}
