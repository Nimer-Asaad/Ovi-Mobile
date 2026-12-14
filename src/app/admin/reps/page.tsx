import { RepDirectory } from "@/components/reps/RepDirectory";
import { PageHeader } from "@/components/ui/PageHeader";
import { prisma } from "@/lib/prisma";
import { getRepStockStats, getRepStockValueCents } from "@/lib/reps";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";

export default async function AdminRepsPage() {
  const user = await requireRole([ROLES.ADMIN, ROLES.ADMIN_ASSISTANT]);

  // ADMIN_ASSISTANT gets a minimal, operational rep picker — just enough to
  // choose the right rep and jump straight to loading their car. It skips
  // /admin/reps/[id] entirely (that page is full rep management, ADMIN-only)
  // rather than trying to hide controls on a page built for admins.
  if (user.role === ROLES.ADMIN_ASSISTANT) {
    const reps = await prisma.salesRepresentative.findMany({
      where: { isActive: true, user: { isActive: true } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        employeeCode: true,
        user: { select: { name: true, phone: true } },
      },
    });

    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="تعبئة سيارات المندوبين" subtitle="اختر مندوباً لتحميل مخزون سيارة أو طلبية زبون" />
        <RepDirectory entries={reps} />
      </div>
    );
  }

  const reps = await prisma.salesRepresentative.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      isActive: true,
      employeeCode: true,
      user: { select: { name: true, email: true, phone: true, isActive: true } },
      carStockLocation: { select: { id: true } },
    },
  });

  const rows = await Promise.all(
    reps.map(async (rep) => {
      const locationId = rep.carStockLocation?.id ?? null;
      const [stats, valueCents] = await Promise.all([
        getRepStockStats(locationId),
        getRepStockValueCents(locationId),
      ]);
      return { ...rep, stats, valueCents };
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="المندوبون" subtitle="مخزون المندوبين المخصص من المستودع الرئيسي" />

      <RepDirectory entries={rows.map(rep => ({
        id: rep.id, employeeCode: rep.employeeCode,
        user: { name: rep.user.name, phone: rep.user.phone, email: rep.user.email },
        overview: {
          active: rep.isActive && rep.user.isActive, units: rep.stats.totalUnits,
          low: rep.stats.lowStockCount, valueCents: rep.valueCents,
        },
      }))} />
    </div>
  );
}
