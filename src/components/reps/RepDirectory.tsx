"use client";

import { useState } from "react";
import { LinkButton } from "@/components/ui/LinkButton";
import { Input } from "@/components/ui/Input";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { formatCurrencyFromCents } from "@/lib/utils";

interface Entry {
  id: string;
  employeeCode: string;
  user: { name: string; phone: string | null; email?: string };
  overview?: { active: boolean; units: number; low: number; valueCents: number };
}

export function RepDirectory({ entries }: { entries: Entry[] }) {
  const [query,setQuery] = useState("");
  const results = entries.filter(({user,employeeCode}) =>
    [user.name,user.email,user.phone,employeeCode].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="w-full max-w-md">
        <Input type="search" aria-label="بحث عن مندوب" placeholder="ابحث باسم المندوب أو رقمه أو هاتفه…" value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      <span className="text-sm text-slate-600">عرض {results.length} من {entries.length}</span>
    </div>
    {!results.length && <p className="rounded-xl border bg-white p-6 text-center">لا يوجد مندوبون مطابقون</p>}
    <div className="grid gap-4 md:grid-cols-2 min-[1460px]:grid-cols-3">
      {results.map(({id,user,employeeCode,overview}) => (
        <article key={id} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-cyan-50 text-xl font-black text-cyan-900">{user.name.charAt(0)}</span>
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-lg">{user.name}</h2>
              <p className="text-xs text-slate-600"><bdi>{employeeCode}</bdi> {user.phone && <> · <bdi>{user.phone}</bdi></>}</p>
            </div>
            {overview && <AdminStatusBadge isActive={overview.active} />}
          </div>
          {user.email && <bdi className="break-all text-right font-sans text-xs text-slate-600">{user.email}</bdi>}
          {overview && <div className="mt-auto flex flex-wrap justify-between gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
            <span>قطع السيارة<strong className="mt-1 block text-lg text-chrome">{overview.units}</strong></span>
            <span>قيمة المخزون<strong className="mt-1 block text-lg text-chrome">{formatCurrencyFromCents(overview.valueCents)}</strong></span>
            <span>مخزون منخفض<strong className={overview.low ? "mt-1 block text-lg text-amber-700" : "mt-1 block text-lg text-emerald-700"}>{overview.low}</strong></span>
          </div>}
          <div className="flex flex-wrap gap-2">
            {/* Load the complete dynamic detail page on the first tap, even during route prefetch. */}
            {overview && <a className="inline-flex min-h-9 flex-1 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 px-3 py-1 text-sm font-semibold hover:bg-slate-100" href={"/admin/reps/" + id}>التفاصيل</a>}
            {overview?.active !== false && <LinkButton className="flex-1 whitespace-nowrap" size="sm" href={"/admin/reps/" + id + "/assign-stock"}>+ تعبئة السيارة</LinkButton>}
            {overview && <LinkButton className="flex-1 whitespace-nowrap" variant="outline" size="sm" href={"/admin/reps/" + id + "/return-stock"}>إرجاع</LinkButton>}
          </div>
        </article>
      ))}
    </div>
  </section>;
}
