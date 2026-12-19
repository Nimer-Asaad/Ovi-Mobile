import Link from "next/link";
import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import { fetchSaleActivityRows, getDefaultReportRange } from "@/lib/reporting";
import { isTerminalOrderStatus } from "@/lib/order-lifecycle-rules";
import { formatBusinessDateTime, formatCurrencyFromCents } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

function validDate(value: unknown, fallback: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "0001-01-01") return fallback;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value) ? value : fallback;
}

export default async function ReturnPicker({ searchParams }: {
  searchParams: Promise<{ from?: string; to?: string; q?: string }>;
}) {
  const { repId } = await requireEffectiveRepresentative();
  const params = await searchParams;
  const defaults = getDefaultReportRange();
  const fromIso = validDate(params.from, defaults.fromIso);
  const toIso = validDate(params.to, defaults.toIso);
  const search = typeof params.q === "string" ? params.q.trim() : "";
  const sales = await fetchSaleActivityRows({ fromIso, toIso, search, salesRepId: repId },
    number => "/rep/sales/" + encodeURIComponent(number));
  const invoices = sales.filter(sale => !isTerminalOrderStatus(sale.status));
  return <div className="mx-auto max-w-3xl space-y-4">
    <PageHeader title="المرتجعات" subtitle="اختر فاتورة المبيعات لتحديد الأصناف والكميات المراد إرجاعها" />
    <form method="get" className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="col-span-2"><Input name="q" label="رقم الفاتورة أو اسم التاجر" defaultValue={search} /></div>
      <Input type="date" name="from" label="من تاريخ" defaultValue={fromIso} />
      <Input type="date" name="to" label="إلى تاريخ" defaultValue={toIso} />
      <Button type="submit" className="col-span-2">بحث</Button>
    </form>
    {!invoices.length && <p className="rounded-2xl bg-white p-5 text-center">{fromIso > toIso ? "راجع ترتيب التاريخين" : "لا توجد فواتير مطابقة ضمن الفترة المحددة"}</p>}
    {invoices.map(sale => <article key={sale.key} className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap justify-between gap-2 font-bold"><bdi>{sale.merchantName}</bdi><span>{formatCurrencyFromCents(sale.totalCents)}</span></div>
      <p className="my-2 text-sm text-slate-600"><bdi>{sale.documentNumber}</bdi> · {formatBusinessDateTime(sale.businessCreatedAt)}</p>
      <div className="flex gap-3 text-sm font-bold">
        <Link href={sale.href + "/return"} className="rounded-xl bg-cyan-700 px-4 py-3 text-white">تسجيل مرتجع</Link>
        <Link href={sale.href} className="px-2 py-3 text-cyan-800">عرض الفاتورة</Link>
      </div>
    </article>)}
  </div>;
}
