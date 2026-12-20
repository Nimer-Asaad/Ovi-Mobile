import {Visit} from "./Visit";
import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import { PageHeader } from "@/components/ui/PageHeader";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Badge } from "@/components/ui/Badge";
import { formatCurrencyFromCents } from "@/lib/utils";
import { MERCHANT_STATUSES } from "@/lib/constants";
import { getMerchantStatusLabel, getMerchantStatusBadgeVariant } from "@/lib/merchant-labels";
import { getMerchantsForRep, getRepMerchantRegions } from "@/lib/rep-merchants";

interface RepMerchantsPageProps {
  searchParams: Promise<{ region?: string; q?: string; sort?:string; payment?: string }>;
}

/** Merchants assigned to the signed-in rep (Merchant.assignedRepId) — see
 * getMerchantsForRep in src/lib/rep-merchants.ts. Mobile-first card list
 * (not the desktop AdminTable pattern): a rep works this page primarily
 * from a phone, so each merchant is one tall, thumb-friendly card with a
 * large readable balance and full-width action buttons, never a
 * horizontally-scrolling table. Search/region filtering happens
 * server-side via a plain GET form, same convention as every other
 * search+filter page in this app. */
export default async function RepMerchantsPage({ searchParams }: RepMerchantsPageProps) {
  const effectiveRep = await requireEffectiveRepresentative();
  const { region, q, sort, payment } = await searchParams;
  const trimmedQuery = q?.trim().toLowerCase();

  const [allMerchants, regions] = await Promise.all([
    getMerchantsForRep(effectiveRep.repId, region),
    getRepMerchantRegions(effectiveRep.repId),
  ]);

  const merchants = trimmedQuery
    ? allMerchants.filter(
        (merchant) => merchant.businessName.toLowerCase().includes(trimmedQuery) || (merchant.phone ?? "").toLowerCase().includes(trimmedQuery),
      )
    : allMerchants;
  if(sort==="debt")merchants.sort((a,b)=>b.balanceCents-a.balanceCents);
  if(sort==="payment")merchants.sort((a,b)=>a.lastPaid-b.lastPaid);
  if(sort==="region")merchants.sort((a,b)=>(a.region||"").localeCompare(b.region||"","ar"));

  return (
    <div className="flex flex-col gap-6">
      {payment === "1" ? <PageHeader title="تسجيل دفعة" subtitle="اختر التاجر لتسجيل المبلغ والخصم" /> : <PageHeader title="التجار" subtitle="التجار المعينون لك — بيع، تسجيل دفعة، أو مراجعة كشف الحساب" />}

      <LinkButton href="/rep/visits" variant="outline">سجل الزيارات</LinkButton>
      <form method="GET" className="grid grid-cols-1 gap-3 rounded-card border border-navy-soft bg-navy-surface p-4 sm:grid-cols-4">
        {payment === "1" && <input type="hidden" name="payment" value="1" />}
        <Input name="q" label="ابحث بالاسم أو الهاتف" defaultValue={q ?? ""} placeholder="اسم التاجر أو رقم الهاتف..." />
        {regions.length > 0 && (
          <Select name="region" label="المنطقة" defaultValue={region ?? ""}>
            <option value="">كل المناطق</option>
            {regions.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        )}
        <Select name="sort" label="الترتيب" defaultValue={sort||""}>
          <option value="">الاسم</option><option value="debt">أكبر دين</option>
          <option value="payment">الأقدم دفعاً (بدون دفعات أولاً)</option><option value="region">المنطقة</option>
        </Select>
        <div className="flex items-end">
          <Button type="submit" className="w-full sm:w-auto">
            تصفية
          </Button>
        </div>
      </form>

      {merchants.length === 0 ? (
        <p className="rounded-card border border-navy-soft bg-navy-surface p-6 text-center text-sm text-neutral-bg/60">
          {allMerchants.length === 0 ? "لا يوجد تجار معينون لك بعد" : "لا توجد نتائج مطابقة"}
        </p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {merchants.map((merchant) => (
            payment === "1" ? <LinkButton key={merchant.id} variant="secondary" href={`/rep/merchants/${merchant.id}#payment`} className="h-auto justify-between gap-3 p-4 text-start">
              <span className="min-w-0 break-words">{merchant.businessName}<small className="block font-medium text-slate-600">{merchant.phone}</small></span>
              <span className="shrink-0 text-cyan-800">{formatCurrencyFromCents(Math.max(merchant.balanceCents, 0))} ←</span>
            </LinkButton> :
            <div key={merchant.id} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="whitespace-normal break-words text-base font-semibold text-neutral-bg">{merchant.businessName}</p>
                  <p className="mt-0.5 text-sm text-neutral-bg/60">
                    {merchant.phone ?? "بدون رقم هاتف"}
                    {merchant.region && ` — ${merchant.region}`}
                  </p>
                </div>
                <Badge variant={getMerchantStatusBadgeVariant(merchant.status)}>{getMerchantStatusLabel(merchant.status)}</Badge>
              </div>

              <div className="rounded-card bg-slate-50 px-4 py-3">
                <p className="text-xs text-neutral-bg/50">الرصيد المستحق</p>
                <p className={`text-2xl font-bold ${merchant.balanceCents > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                  {formatCurrencyFromCents(Math.max(merchant.balanceCents, 0))}
                </p>
              </div>

              <small>{merchant.lastPaid?"آخر دفعة "+new Date(merchant.lastPaid).toLocaleDateString("ar-EG",{timeZone:"Asia/Hebron"}):"لا توجد دفعات"}</small>
              <Visit id={merchant.id}/>
              <div className="mt-auto grid grid-cols-2 gap-2">
                {merchant.status === MERCHANT_STATUSES.APPROVED ? (
                  <LinkButton href={`/rep/sales/new?merchantId=${merchant.id}`} size="sm" className="w-full sm:w-auto">
                    بيع للتاجر
                  </LinkButton>
                ) : (
                  <Button size="sm" className="w-full" disabled title="التاجر موقوف حالياً ولا يمكن البيع له">
                    بيع للتاجر
                  </Button>
                )}
                <LinkButton href={`/rep/merchants/${merchant.id}#payment`} size="sm" variant="outline" className="w-full sm:w-auto">
                  تسجيل دفعة
                </LinkButton>
                <LinkButton href={`/rep/merchants/${merchant.id}/statement`} size="sm" variant="outline" className="w-full sm:w-auto">
                  كشف الحساب
                </LinkButton>
                <LinkButton href={`/rep/merchants/${merchant.id}`} size="sm" variant="ghost" className="w-full sm:w-auto">
                  تفاصيل التاجر
                </LinkButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
