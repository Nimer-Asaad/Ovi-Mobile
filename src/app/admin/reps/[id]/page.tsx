import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/LinkButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { StartImpersonationButton } from "@/components/admin/reps/StartImpersonationButton";
import { RepTransactionsPrintForm } from "@/components/admin/reps/RepTransactionsPrintForm";
import { getBusinessDateIso } from "@/lib/reporting";
import { getRepStockStats, getRepStockValueCents } from "@/lib/reps";
import { RepCarStockSummary } from "@/components/reps/RepCarStockSummary";
import { RepCarProductGrid } from "@/components/reps/RepCarProductGrid";
import { RepTransferHistory } from "@/components/reps/RepTransferHistory";
import { RepStockRequestStatusBadge } from "@/components/reps/RepStockRequestStatusBadge";
import { RepCustomerOrdersCard } from "@/components/reps/RepCustomerOrdersCard";
import { getActiveRequestCountForRep, getLatestRequestsForRep } from "@/lib/rep-stock-requests";
import { getRepCustomerEngagementRows } from "@/lib/rep-customer-orders";
import { getMerchantsForRep } from "@/lib/rep-merchants";
import { ORDER_SOURCES, STOCK_MOVEMENT_TYPES, ROLES } from "@/lib/constants";
import { requireRole } from "@/lib/auth/guards";
import type { RepTransferHistoryRow } from "@/components/reps/RepTransferHistory";

interface AdminRepDetailPageProps {
  params: Promise<{ id: string }>;
}

// Full rep management dashboard (stock requests, sales, customer-order
// cancellation, return-stock link) — ADMIN_ASSISTANT never needs any of it
// and reaches assign-stock directly from the minimal /admin/reps list
// instead (see that page.tsx). Explicit re-guard here even though the
// nested layout.tsx now allows both roles, since this specific page must
// stay narrower than the rest of the subtree.
export default async function AdminRepDetailPage({ params }: AdminRepDetailPageProps) {
  await requireRole([ROLES.ADMIN]);
  const { id } = await params;

  const rep = await prisma.salesRepresentative.findUnique({
    where: { id },
    select: {
      id: true,
      employeeCode: true,
      isActive: true,
      user: { select: { name: true, email: true, phone: true, isActive: true } },
      carStockLocation: { select: { id: true, name: true } },
    },
  });

  if (!rep) {
    notFound();
  }

  const locationId = rep.carStockLocation?.id ?? null;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    stats,
    valueCents,
    stockItems,
    movements,
    activeRequestCount,
    latestRequests,
    todaySalesCount,
    customerEngagementRows,
    repMerchants,
  ] = await Promise.all([
    getRepStockStats(locationId),
    getRepStockValueCents(locationId),
    locationId
      ? prisma.inventoryItem.findMany({
          where: { locationId, quantity: { gt: 0 } },
          orderBy: { updatedAt: "desc" },
          select: {
            quantity: true,
            variantId: true,
            variant: { select: { phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } } } },
            deviceColorVariantId: true,
            deviceColorVariant: { select: { phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } }, color: { select: { name: true, nameAr: true } } } },
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                nameAr: true,
                category: { select: { name: true, nameAr: true } },
                brand: { select: { name: true } },
                images: {
                  select: { url: true, altText: true },
                  orderBy: [{ isMain: "desc" }, { sortOrder: "asc" }],
                  take: 1,
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    locationId
      ? prisma.stockMovement.findMany({
          where: { OR: [{ fromLocationId: locationId }, { toLocationId: locationId }] },
          orderBy: { createdAt: "desc" },
          take: 40,
          select: {
            id: true,
            type: true,
            quantity: true,
            note: true,
            createdAt: true,
            transferBatchId: true,
            product: { select: { sku: true, name: true, nameAr: true } },
            variant: { select: { phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } } } },
            deviceColorVariant: { select: { phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } }, color: { select: { name: true, nameAr: true } } } },
          },
        })
      : Promise.resolve([]),
    getActiveRequestCountForRep(rep.id),
    getLatestRequestsForRep(rep.id, 5),
    // Count only — the "عدد مبيعات اليوم" stat tile is the sole remaining
    // use of this query now that the separate "مبيعات اليوم" card (which
    // needed the full row list) has been folded into the unified "طلبات
    // الزبائن" card below via getRepCustomerEngagementRows.
    prisma.order.count({
      where: { createdByRepId: rep.id, source: ORDER_SOURCES.REP_SALE, createdAt: { gte: startOfToday } },
    }),
    // every order of this rep, not only the latest 10 / today's (see the doc comment)
    getRepCustomerEngagementRows(rep.id, 10, { all: true }),
    getMerchantsForRep(rep.id),
  ]);

  // Movements sharing a transferBatchId were all created by the same
  // multi-product admin submission (see RepStockTransferBatch) — collapse
  // them into a single history row linking to the combined batch invoice,
  // instead of one row per product. Movements without a batch (SALE_OUT,
  // and any REP_ASSIGNMENT/REP_RETURN row created before batching existed)
  // keep their own row, linking to the legacy single-movement invoice.
  const historyRows: RepTransferHistoryRow[] = (() => {
    const batchRows = new Map<string, RepTransferHistoryRow & { productCount: number }>();
    const rows: (RepTransferHistoryRow & { productCount: number })[] = [];
    for (const movement of movements) {
      const optionLabel = movement.variant
        ? `${movement.variant.phoneModel.phoneBrand.nameAr ?? movement.variant.phoneModel.phoneBrand.name} / ${movement.variant.phoneModel.nameAr ?? movement.variant.phoneModel.name}`
        : movement.deviceColorVariant
          ? `${movement.deviceColorVariant.phoneModel.phoneBrand.nameAr ?? movement.deviceColorVariant.phoneModel.phoneBrand.name} / ${movement.deviceColorVariant.phoneModel.nameAr ?? movement.deviceColorVariant.phoneModel.name} / ${movement.deviceColorVariant.color.nameAr ?? movement.deviceColorVariant.color.name}`
          : null;
      const productLabel = `${movement.product.nameAr ?? movement.product.name}${optionLabel ? ` — ${optionLabel}` : ""}`;
      const isTransfer = movement.type === STOCK_MOVEMENT_TYPES.REP_ASSIGNMENT || movement.type === STOCK_MOVEMENT_TYPES.REP_RETURN;

      if (movement.transferBatchId) {
        const existing = batchRows.get(movement.transferBatchId);
        if (existing) {
          existing.quantity += movement.quantity;
          existing.productCount += 1;
          existing.productLabel = `${existing.productCount} منتجات`;
        } else {
          const row = {
            key: movement.transferBatchId,
            type: movement.type,
            quantity: movement.quantity,
            note: movement.note,
            createdAt: movement.createdAt,
            productLabel,
            productCount: 1,
            invoiceHref: `/admin/reps/${rep.id}/transfer-batches/${movement.transferBatchId}/invoice`,
          };
          batchRows.set(movement.transferBatchId, row);
          rows.push(row);
        }
        continue;
      }

      rows.push({
        key: movement.id,
        type: movement.type,
        quantity: movement.quantity,
        note: movement.note,
        createdAt: movement.createdAt,
        productLabel,
        productCount: 1,
        invoiceHref: isTransfer ? `/admin/reps/${rep.id}/transfers/${movement.id}/invoice` : null,
      });
    }
    return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  })();

  const gridItems = stockItems.map((item) => ({
    productId: item.product.id,
    variantId: item.variantId,
    variantLabel: item.variant ? `${item.variant.phoneModel.phoneBrand.nameAr ?? item.variant.phoneModel.phoneBrand.name} / ${item.variant.phoneModel.nameAr ?? item.variant.phoneModel.name}` : null,
    deviceColorVariantId: item.deviceColorVariantId,
    deviceColorVariantLabel: item.deviceColorVariant ? `${item.deviceColorVariant.phoneModel.phoneBrand.nameAr ?? item.deviceColorVariant.phoneModel.phoneBrand.name} / ${item.deviceColorVariant.phoneModel.nameAr ?? item.deviceColorVariant.phoneModel.name} / ${item.deviceColorVariant.color.nameAr ?? item.deviceColorVariant.color.name}` : null,
    sku: item.product.sku,
    name: item.product.name,
    nameAr: item.product.nameAr,
    quantity: item.quantity,
    categoryLabel: item.product.category?.nameAr ?? item.product.category?.name ?? null,
    brandLabel: item.product.brand?.name ?? null,
    thumbnailUrl: item.product.images[0]?.url ?? null,
    thumbnailAlt: item.product.images[0]?.altText ?? null,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={rep.user.name}
        subtitle={rep.employeeCode}
        actions={
          <>
            <AdminStatusBadge isActive={rep.isActive && rep.user.isActive} />
            {rep.isActive && rep.user.isActive && <StartImpersonationButton repId={rep.id} repName={rep.user.name} />}
          </>
        }
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3">عمليات السيارة</h2>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <LinkButton href={"/admin/reps/"+rep.id+"/visits"} variant="outline">سجل الزيارات</LinkButton>
          <LinkButton href={"/admin/reps/" + rep.id + "/assign-stock"} className="px-1">+ تعبئة السيارة</LinkButton>
          <LinkButton href={"/admin/reps/" + rep.id + "/return-stock"} variant="outline" className="px-1">إرجاع من السيارة</LinkButton>
          <LinkButton href={"/admin/reps/" + rep.id + "/sales/new"} variant="secondary" className="px-1">تسجيل بيع</LinkButton>
          <LinkButton href={"/admin/rep-requests?salesRepId=" + rep.id} variant="secondary" className="px-1">طلبات المندوب</LinkButton>
        </div>
        <details className="mt-4 border-t pt-3">
          <summary className="cursor-pointer text-sm font-bold text-cyan-800">الطباعة والجرد وكشوف الحساب</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton href={"/admin/reps/" + rep.id + "/inventory-sheet"} variant="outline">طباعة كشف الجرد</LinkButton>
            <LinkButton href={"/admin/reps/" + rep.id + "/dispatch-note"} target="_blank" variant="outline">إرسالية السيارة</LinkButton>
            <LinkButton href={"/admin/reps/" + rep.id + "/merchant-debts"} target="_blank" variant="outline">طباعة مديونية التجار</LinkButton>
            <RepTransactionsPrintForm repId={rep.id} defaultDate={getBusinessDateIso()} />
          </div>
        </details>
      </section>

      <RepCarStockSummary
        totalUnits={stats.totalUnits}
        distinctProducts={stats.distinctProducts}
        lowStockCount={stats.lowStockCount}
        valueCents={valueCents}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="طلبات مخزون نشطة" value={String(activeRequestCount)} />
        <StatCard label="عدد مبيعات اليوم" value={String(todaySalesCount)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>معلومات المندوب</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-neutral-bg/50">البريد الإلكتروني</dt>
              <dd className="break-all text-neutral-bg">{rep.user.email}</dd>
            </div>
            <div>
              <dt className="text-neutral-bg/50">الهاتف</dt>
              <dd className="text-neutral-bg">{rep.user.phone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-neutral-bg/50">موقع المخزون</dt>
              <dd className="text-neutral-bg">{rep.carStockLocation?.name ?? "لم يُخصص بعد"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>طلبات مخزون السيارة</CardTitle>
          <Link href={`/admin/rep-requests?salesRepId=${rep.id}`} className="text-sm text-gold-champagne hover:underline">
            عرض الكل
          </Link>
        </CardHeader>
        <CardContent>
          {latestRequests.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-bg/50">لا توجد طلبات بعد</p>
          ) : (
            <div className="flex flex-col divide-y divide-navy-soft">
              {latestRequests.map((request) => (
                <Link
                  key={request.id}
                  href={`/admin/rep-requests/${request.id}`}
                  className="flex items-center justify-between py-2 first:pt-0 last:pb-0 hover:opacity-80"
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

      {/* Unified "customer engagement" list — replaces the two previously
       * separate sections (a "طلبات الزبائن" card for RepCustomerOrder
       * templates and a "مبيعات اليوم" card for today's ad-hoc rep sales),
       * which showed overlapping/related records (the same named-customer
       * workflow at different lifecycle stages) in two disconnected places.
       * See getRepCustomerEngagementRows for how the two sources are merged
       * without ever duplicating one real event. */}
      <RepCustomerOrdersCard repId={rep.id} rows={customerEngagementRows} merchants={repMerchants} />

      <RepCarProductGrid items={gridItems} />

      <RepTransferHistory rows={historyRows} />
    </div>
  );
}
