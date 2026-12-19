import Link from "next/link";
import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { getRepStockStats } from "@/lib/reps";
import { getMovementTypeLabel, getMovementTypeBadgeVariant } from "@/lib/inventory-labels";
import { formatCurrencyFromCents } from "@/lib/utils";
import { RepMobileHome } from "@/components/reps/RepMobileNav";
import { RepHero } from "@/components/reps/RepHero";
import { RepStockRequestStatusBadge } from "@/components/reps/RepStockRequestStatusBadge";
import { getActiveRequestCountForRep, getLatestRequestsForRep } from "@/lib/rep-stock-requests";
import { getRepMerchantsFleetSummary } from "@/lib/rep-merchants";
import { computeActivityTotals, fetchPaymentActivityRows, fetchSaleActivityRows, getBusinessMonthRange } from "@/lib/reporting";


function SectionHeader({ title }: { title: string }) {
  return <h2 className="border-s-4 border-cyan-500 ps-3 text-lg font-extrabold text-neutral-bg">{title}</h2>;
}

export default async function RepDashboardPage() {
  const effectiveRep = await requireEffectiveRepresentative();
  const repId = effectiveRep.repId;
  const locationId = effectiveRep.carStockLocationId;
  const monthRange = getBusinessMonthRange();
  const today = monthRange.toIso;

  const [
    stats,
    recentMovements,
    todaySales,
    todayPayments,
    monthSales,
    activeRequestCount,
    latestRequests,
    merchantsSummary,
  ] = await Promise.all([
    getRepStockStats(locationId),
    locationId
      ? prisma.stockMovement.findMany({
          where: { OR: [{ fromLocationId: locationId }, { toLocationId: locationId }] },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            type: true,
            quantity: true,
            createdAt: true,
            product: { select: { sku: true, name: true, nameAr: true } },
          },
        })
      : Promise.resolve([]),
    fetchSaleActivityRows({ fromIso: today, toIso: today, salesRepId: repId }, number => "/rep/sales/" + number),
    fetchPaymentActivityRows(
      { fromIso: today, toIso: today, attributedRepId: repId },
      payment => "/rep/sales/payments/" + payment.id,
      number => "/rep/sales/" + number,
      payment => "/rep/sales/payments/new?replacementFor=" + payment.id,
    ),
    // Current-month KPI: the SAME canonical report rows/totals /rep/sales shows
    // (REP attribution by Order.createdByRepId, Palestine business dates,
    // cancelled/returned sales excluded) — never a separate sales formula.
    fetchSaleActivityRows(
      { fromIso: monthRange.fromIso, toIso: monthRange.toIso, salesRepId: repId },
      (orderNumber) => `/rep/sales/${orderNumber}`,
    ),
    getActiveRequestCountForRep(repId),
    getLatestRequestsForRep(repId, 3),
    getRepMerchantsFleetSummary(repId),
  ]);

  const todayTotals = computeActivityTotals(todaySales, todayPayments);
  const monthTotals = computeActivityTotals(monthSales, []);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <RepMobileHome sales={todayTotals.salesTotalCents} payments={todayTotals.paymentsTotalCents} today={today} />
      <div className="hidden lg:block"><RepHero repName={effectiveRep.repName} /></div>

      <section className="flex flex-col gap-4">
        <SectionHeader title="المبيعات" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard label="مبيعات اليوم" value={String(todayTotals.salesCount)} />
          <StatCard label="إجمالي مبيعات اليوم" value={formatCurrencyFromCents(todayTotals.salesTotalCents)} />
          <StatCard label="عدد مبيعات الشهر الحالي" value={String(monthTotals.salesCount)} />
          <StatCard label="مجموع مبيعات الشهر الحالي" value={formatCurrencyFromCents(monthTotals.salesTotalCents)} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader title="المخزون" />



        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard label="إجمالي الوحدات المخصصة" value={String(stats.totalUnits)} />
          <StatCard label="عدد المنتجات المختلفة" value={String(stats.distinctProducts)} />
          <StatCard
            label="مخزون منخفض"
            value={String(stats.lowStockCount)}
            badge={{
              text: stats.lowStockCount > 0 ? "تنبيه" : "جيد",
              variant: stats.lowStockCount > 0 ? "warning" : "success",
            }}
          />
          <StatCard label="طلبات مخزون نشطة" value={String(activeRequestCount)} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>آخر الحركات</CardTitle><Link href="/rep/movements" className="text-sm font-bold text-cyan-800">عرض الكل ←</Link>
          </CardHeader>
          <CardContent>
            {recentMovements.length === 0 ? (
              <p className="text-sm text-neutral-bg/60">لا توجد حركات مخزون بعد.</p>
            ) : (
              <div className="flex flex-col divide-y divide-navy-soft">
                {recentMovements.map((movement) => (
                  <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="text-sm text-neutral-bg">{movement.product.nameAr ?? movement.product.name}</p>
                      <p className="text-xs text-neutral-bg/50">
                        {movement.product.sku} — {new Date(movement.createdAt).toLocaleDateString("ar")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getMovementTypeBadgeVariant(movement.type)}>
                        {getMovementTypeLabel(movement.type)}
                      </Badge>
                      <span className="text-sm text-neutral-bg/70">{movement.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>طلبات تزويد المخزون</CardTitle><Link href="/rep/requests" className="text-sm font-bold text-cyan-800">عرض الكل ←</Link>
          </CardHeader>
          <CardContent>
            {latestRequests.length === 0 ? (
              <p className="text-sm text-neutral-bg/60">لم ترسل أي طلب تزويد مخزون بعد.</p>
            ) : (
              <div className="flex flex-col divide-y divide-navy-soft">
                {latestRequests.map((request) => (
                  <Link
                    key={request.id}
                    href={`/rep/requests/${request.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 hover:opacity-80"
                  >
                    <div>
                      <p className="text-sm text-neutral-bg">{request.requestNumber ?? request.id}</p>
                      <p className="text-xs text-neutral-bg/50">
                        {new Date(request.createdAt).toLocaleDateString("ar")} — {request.itemCount} منتج
                      </p>
                    </div>
                    <RepStockRequestStatusBadge status={request.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader title="التجار والدفعات" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard label="عدد التجار المعينين لك" value={String(merchantsSummary.merchantCount)} />
          <StatCard
            label="إجمالي الرصيد المستحق عليهم"
            value={formatCurrencyFromCents(merchantsSummary.totalBalanceCents)}
            badge={
              merchantsSummary.totalBalanceCents > 0
                ? { text: "دين قائم", variant: "danger" }
                : { text: "لا يوجد دين", variant: "success" }
            }
          />
        </div>
      </section>
    </div>
  );
}
