import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { StatCard } from "@/components/ui/StatCard";
import { DashboardSection } from "@/components/ui/DashboardSection";
import { ChartCard } from "@/components/admin/dashboard/ChartCard";
import { DashboardLineChart } from "@/components/admin/dashboard/DashboardLineChart";
import { DashboardBarChart } from "@/components/admin/dashboard/DashboardBarChart";
import { DashboardDonutChart } from "@/components/admin/dashboard/DashboardDonutChart";
import { formatCurrencyFromCents } from "@/lib/utils";
import { ORDER_STATUSES, ORDER_SOURCES, MERCHANT_STATUSES, ROLES } from "@/lib/constants";
import { requireRole } from "@/lib/auth/guards";
import { getInventoryDashboardStats } from "@/lib/inventory";
import { getRepFleetStats } from "@/lib/reps";
import {
  getOrdersSalesTrend,
  getOrdersByStatusBreakdown,
  getTopStockProducts,
  getMerchantStatusBreakdown,
  getRepSalesByRep,
} from "@/lib/admin-dashboard";
import type { BadgeVariant } from "@/components/ui/Badge";

interface DashboardStat {
  label: string;
  value: string;
  badge: { text: string; variant: BadgeVariant };
}

// This overview is business-analytics (revenue, sales trends, merchant/rep
// breakdowns) — narrows the outer /admin layout's ADMIN | ADMIN_ASSISTANT
// gate back down to ADMIN alone. An ADMIN_ASSISTANT session hitting /admin
// directly (e.g. a stale bookmark) bounces through /dashboard, which then
// forwards it to /admin/orders via getPostLoginRedirect — see
// src/app/dashboard/page.tsx.
export default async function AdminDashboardPage() {
  await requireRole([ROLES.ADMIN]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    totalProducts,
    activeProducts,
    categoriesCount,
    brandsCount,
    suppliersCount,
    totalOrders,
    todayOrders,
    pendingOrders,
    deliveredSales,
    inventoryStats,
    repFleetStats,
    todayRepSalesCount,
    todayRepSalesAgg,
    totalRepSalesCount,
    totalRepSalesAgg,
    totalMerchants,
    pendingMerchants,
    approvedMerchants,
    rejectedMerchants,
    wholesaleOrdersCount,
    wholesaleOrdersAgg,
    ordersSalesTrend,
    ordersByStatus,
    topStockProducts,
    merchantStatusBreakdown,
    repSalesByRep,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.category.count(),
    prisma.brand.count(),
    prisma.supplier.count(),
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: startOfToday } } }),
    prisma.order.count({ where: { status: ORDER_STATUSES.PENDING } }),
    prisma.order.aggregate({ where: { status: ORDER_STATUSES.DELIVERED }, _sum: { totalCents: true } }),
    getInventoryDashboardStats(),
    getRepFleetStats(),
    prisma.order.count({ where: { source: ORDER_SOURCES.REP_SALE, createdAt: { gte: startOfToday } } }),
    prisma.order.aggregate({
      where: { source: ORDER_SOURCES.REP_SALE, createdAt: { gte: startOfToday } },
      _sum: { totalCents: true },
    }),
    prisma.order.count({ where: { source: ORDER_SOURCES.REP_SALE } }),
    prisma.order.aggregate({ where: { source: ORDER_SOURCES.REP_SALE }, _sum: { totalCents: true } }),
    prisma.merchant.count(),
    prisma.merchant.count({ where: { status: MERCHANT_STATUSES.PENDING } }),
    prisma.merchant.count({ where: { status: MERCHANT_STATUSES.APPROVED } }),
    prisma.merchant.count({ where: { status: MERCHANT_STATUSES.REJECTED } }),
    prisma.order.count({ where: { source: ORDER_SOURCES.WHOLESALE } }),
    prisma.order.aggregate({ where: { source: ORDER_SOURCES.WHOLESALE }, _sum: { totalCents: true } }),
    getOrdersSalesTrend(),
    getOrdersByStatusBreakdown(),
    getTopStockProducts(6),
    getMerchantStatusBreakdown(),
    getRepSalesByRep(8),
  ]);

  const summaryStats: (DashboardStat & { href: string })[] = [
    { href: "/admin/products", label: "إجمالي المنتجات", value: String(totalProducts), badge: { text: "مباشر", variant: "gold" } },
    { href: "/admin/orders", label: "إجمالي الطلبات", value: String(totalOrders), badge: { text: "مباشر", variant: "gold" } },
    {
      href: "/admin/orders", label: "طلبات قيد الانتظار",
      value: String(pendingOrders),
      badge: pendingOrders > 0 ? { text: "تنبيه", variant: "warning" } : { text: "لا يوجد", variant: "neutral" },
    },
    { href: "/admin/inventory", label: "إجمالي وحدات المخزون", value: String(inventoryStats.totalStockUnits), badge: { text: "مباشر", variant: "gold" } },
    { href: "/admin/merchants", label: "إجمالي التجار", value: String(totalMerchants), badge: { text: "مباشر", variant: "neutral" } },
    { href: "/admin/reps", label: "إجمالي المندوبين", value: String(repFleetStats.totalReps), badge: { text: "مباشر", variant: "neutral" } },
  ];

  const catalogStats: DashboardStat[] = [
    { label: "المنتجات المفعّلة", value: String(activeProducts), badge: { text: "مباشر", variant: "success" } },
    { label: "الأقسام", value: String(categoriesCount), badge: { text: "مباشر", variant: "neutral" } },
    { label: "العلامات التجارية", value: String(brandsCount), badge: { text: "مباشر", variant: "neutral" } },
    { label: "الموردون", value: String(suppliersCount), badge: { text: "مباشر", variant: "neutral" } },
    {
      label: "مخزون منخفض",
      value: String(inventoryStats.lowStockProducts),
      badge: inventoryStats.lowStockProducts > 0 ? { text: "تنبيه", variant: "warning" } : { text: "جيد", variant: "success" },
    },
  ];

  const inventoryOverviewStats: DashboardStat[] = [
    {
      label: "منتجات بمخزون منخفض",
      value: String(inventoryStats.lowStockProducts),
      badge:
        inventoryStats.lowStockProducts > 0
          ? { text: "تنبيه", variant: "warning" }
          : { text: "جيد", variant: "success" },
    },
    {
      label: "منتجات نفدت من المخزون",
      value: String(inventoryStats.outOfStockProducts),
      badge:
        inventoryStats.outOfStockProducts > 0
          ? { text: "تنبيه", variant: "warning" }
          : { text: "جيد", variant: "success" },
    },
    {
      label: "آخر حركة مخزون",
      value: inventoryStats.latestMovementAt
        ? new Date(inventoryStats.latestMovementAt).toLocaleDateString("ar")
        : "لا يوجد",
      badge: { text: "مباشر", variant: "neutral" },
    },
  ];

  const merchantExtraStats: DashboardStat[] = [
    {
      label: "قيد المراجعة",
      value: String(pendingMerchants),
      badge: pendingMerchants > 0 ? { text: "تنبيه", variant: "warning" } : { text: "لا يوجد", variant: "neutral" },
    },
    { label: "معتمدون", value: String(approvedMerchants), badge: { text: "مباشر", variant: "success" } },
    {
      label: "مرفوضون",
      value: String(rejectedMerchants),
      badge: rejectedMerchants > 0 ? { text: "تنبيه", variant: "warning" } : { text: "لا يوجد", variant: "neutral" },
    },
    {
      label: "إجمالي قيمة طلبات الجملة",
      value: formatCurrencyFromCents(wholesaleOrdersAgg._sum.totalCents ?? 0),
      badge: { text: `${wholesaleOrdersCount} طلب`, variant: "gold" },
    },
  ];

  const repExtraStats: DashboardStat[] = [
    { label: "مندوبون لديهم مخزون", value: String(repFleetStats.repsWithStock), badge: { text: "مباشر", variant: "neutral" } },
    {
      label: "إجمالي الوحدات المخصصة للمندوبين",
      value: String(repFleetStats.totalUnitsAssigned),
      badge: { text: "مباشر", variant: "gold" },
    },
    {
      label: "إجمالي مبيعات المندوبين اليوم",
      value: formatCurrencyFromCents(todayRepSalesAgg._sum.totalCents ?? 0),
      badge: { text: `${todayRepSalesCount} عملية`, variant: "success" },
    },
    {
      label: "إجمالي قيمة مبيعات المندوبين",
      value: formatCurrencyFromCents(totalRepSalesAgg._sum.totalCents ?? 0),
      badge: { text: `${totalRepSalesCount} عملية`, variant: "neutral" },
    },
  ];

  const isTrendEmpty = ordersSalesTrend.every((day) => day.orders === 0);
  const isSalesTrendEmpty = ordersSalesTrend.every((day) => day.salesCents === 0);
  const isOrdersByStatusEmpty = ordersByStatus.every((slice) => slice.value === 0);
  const isMerchantStatusEmpty = merchantStatusBreakdown.every((slice) => slice.value === 0);

  return (
    <div className="flex flex-col gap-6">
      <section className="overview flex flex-wrap items-center justify-between gap-5 rounded-3xl p-5 text-white sm:p-7">
        <div>
          <p className="mb-2 text-sm font-bold text-cyan-200">نظرة عامة</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">أداء المتجر</h1>
          <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold">
            <Link className="rounded-xl bg-cyan-300 px-4 py-2.5 text-chrome hover:bg-cyan-200" href="/admin/orders/new">+ بيع جديد</Link>
            <Link className="rounded-xl border border-white/40 px-4 py-2.5 hover:bg-white/10" href="/admin/products/new">+ إضافة منتج</Link>
            <Link className="rounded-xl border border-white/40 px-4 py-2.5 hover:bg-white/10" href="/admin/reps">سيارات المندوبين</Link>
          </div>
        </div>
        <div className="flex flex-wrap gap-6 rounded-2xl bg-white/10 p-4 text-sm sm:gap-10 sm:p-5">
          <div>طلبات اليوم<strong className="mt-2 block text-2xl">{todayOrders}</strong></div>
          <div>إجمالي المبيعات المسلّمة<strong className="mt-2 block text-2xl">{formatCurrencyFromCents(deliveredSales._sum.totalCents ?? 0)}</strong></div>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 min-[1400px]:grid-cols-6">
        {summaryStats.map((stat) => (
          <Link key={stat.label} href={stat.href}
            className="group flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-cyan-500 hover:shadow-md">
            <span className="text-sm font-bold text-slate-600">{stat.label}</span>
            <div className="flex items-center justify-between gap-1">
              <strong className={stat.badge.variant === "warning" ? "text-xl text-amber-700" : "text-xl text-chrome"}>{Number(stat.value).toLocaleString("en-US")}</strong>
              <span aria-hidden className="rounded-full bg-cyan-50 px-2 text-cyan-800 group-hover:bg-cyan-200">↖</span>
            </div>
          </Link>
        ))}
      </div>

      <DashboardSection title="تحليلات المبيعات والطلبات" subtitle="اتجاه الطلبات والمبيعات خلال آخر 7 أيام">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <ChartCard title="الطلبات خلال آخر 7 أيام" isEmpty={isTrendEmpty} emptyMessage="لا توجد طلبات في آخر 7 أيام">
            <DashboardLineChart data={ordersSalesTrend} xKey="label" yKey="orders" color="#18B7D3" />
          </ChartCard>
          <ChartCard title="المبيعات خلال آخر 7 أيام" isEmpty={isSalesTrendEmpty} emptyMessage="لا توجد مبيعات في آخر 7 أيام">
            <DashboardBarChart data={ordersSalesTrend} xKey="label" yKey="salesCents" color="#0F96AE" valueFormat="currency" />
          </ChartCard>
          <ChartCard title="الطلبات حسب الحالة" isEmpty={isOrdersByStatusEmpty} emptyMessage="لا توجد طلبات بعد">
            <DashboardDonutChart data={ordersByStatus} />
          </ChartCard>
        </div>
      </DashboardSection>

      <DashboardSection title="نظرة عامة على الكتالوج" subtitle="إحصائيات مباشرة من كتالوج المنتجات">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {catalogStats.map((stat) => (
            <StatCard key={stat.label} label={stat.label} value={stat.value} badge={stat.badge} />
          ))}
        </div>
      </DashboardSection>

      <DashboardSection title="تحليلات المخزون" subtitle="إحصائيات مباشرة من مخزون المستودع الرئيسي">
        <ChartCard
          title="الأكثر مخزوناً"
          subtitle="أعلى المنتجات كمية في المستودع الرئيسي"
          isEmpty={topStockProducts.length === 0}
          emptyMessage="لا يوجد مخزون في المستودع الرئيسي بعد"
        >
          <DashboardBarChart data={topStockProducts} xKey="label" yKey="value" color="#18B7D3" horizontal />
        </ChartCard>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {inventoryOverviewStats.map((stat) => (
            <StatCard key={stat.label} label={stat.label} value={stat.value} badge={stat.badge} />
          ))}
        </div>
      </DashboardSection>

      <DashboardSection title="تحليلات التجار" subtitle="إحصائيات مباشرة من تجار الجملة وطلباتهم">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartCard title="التجار حسب الحالة" isEmpty={isMerchantStatusEmpty} emptyMessage="لا يوجد تجار بعد">
            <DashboardDonutChart data={merchantStatusBreakdown} />
          </ChartCard>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {merchantExtraStats.map((stat) => (
              <StatCard key={stat.label} label={stat.label} value={stat.value} badge={stat.badge} />
            ))}
          </div>
        </div>
      </DashboardSection>

      <DashboardSection title="تحليلات المندوبين" subtitle="إحصائيات مباشرة من مخزون المندوبين ومبيعاتهم">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {repExtraStats.map((stat) => (
            <StatCard key={stat.label} label={stat.label} value={stat.value} badge={stat.badge} />
          ))}
        </div>

        <div className="mt-4">
          <ChartCard
            title="مبيعات المندوبين"
            subtitle="إجمالي قيمة المبيعات المباشرة لكل مندوب"
            isEmpty={repSalesByRep.length === 0}
            emptyMessage="لا توجد مبيعات مندوبين مسجلة بعد"
          >
            <DashboardBarChart data={repSalesByRep} xKey="label" yKey="value" color="#0F96AE" horizontal valueFormat="currency" />
          </ChartCard>
        </div>
      </DashboardSection>


    </div>
  );
}
