"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatCurrencyFromCents } from "@/lib/utils";
import { savePrices, type Result } from "../actions";

interface Row {
  id: string;
  name: string;
  nameAr: string | null;
  sku: string;
  wholesalePriceCents: number;
  superWholesalePriceCents: number;
}

export function PriceList({ products }: { products: Row[] }) {
  const [query, setQuery] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [state, action, pending] = useActionState(async (prev: Result, form: FormData) => {
    const result = await savePrices(prev, form);
    if (result.success) setEdits({});
    return result;
  }, {});
  const search = query.trim().toLowerCase();
  const filtered = products.filter((p) => [p.sku, p.name, p.nameAr].some((v) => v?.toLowerCase().includes(search)));
  const changed = products.filter((p) => p.id in edits && Math.round(Number(edits[p.id]) * 100) !== p.superWholesalePriceCents);
  const invalid = changed.find((p) => !/^\d+(\.\d{1,2})?$/.test(edits[p.id] ?? "") || Number(edits[p.id]) < 0.01 || Math.round(Number(edits[p.id]) * 100) > p.wholesalePriceCents);
  return (
    <form action={action} className="space-y-3">
      {changed.map((p) => (
        <div key={p.id} hidden>
          <input type="hidden" name={"price-" + p.id} value={edits[p.id]} />
          <input type="hidden" name={"before-" + p.id} value={p.superWholesalePriceCents} />
        </div>
      ))}
      <div className="sticky top-28 z-10 flex flex-wrap items-center gap-3 rounded-card border border-navy-soft bg-navy-surface p-3 shadow-sm md:top-16">
        <Input type="search" placeholder="ابحث بالاسم أو SKU" aria-label="بحث في المنتجات" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button disabled={pending || !changed.length || !!invalid}>{pending ? "جارٍ الحفظ…" : "حفظ التعديلات (" + changed.length + ")"}</Button>
        <span role="status" className={invalid || state.error ? "text-sm text-rose-700" : "text-sm text-emerald-700"}>
          {invalid ? "راجع سعر " + invalid.sku + "، يجب أن يكون موجبًا ولا يتجاوز الجملة." : state.error ?? (!changed.length && state.success)}
        </span>
      </div>
      <div className="divide-y divide-navy-soft rounded-card border border-navy-soft bg-navy-surface">
        {filtered.map((p) => (
          <div key={p.id} className="grid grid-cols-2 items-center gap-3 p-4 sm:grid-cols-[1fr_8rem_9rem]">
            <div className="col-span-2 sm:col-span-1">
              <p className="font-semibold">{p.nameAr || p.name}</p>
              <bdi className="text-xs text-neutral-bg/60">{p.sku}</bdi>
            </div>
            <div><p className="text-xs text-neutral-bg/60">الجملة</p>{formatCurrencyFromCents(p.wholesalePriceCents)}</div>
            <Input id={p.id} label="جملة الجملة (₪)" type="number" min="0.01" max={p.wholesalePriceCents / 100} step="0.01"
              dir="ltr" className="w-full" required disabled={pending}
              value={edits[p.id] ?? (p.superWholesalePriceCents / 100).toFixed(2)}
              onChange={(e) => setEdits({ ...edits, [p.id]: e.target.value })} />
          </div>
        ))}
        {!filtered.length && <p className="p-6 text-center">لا توجد منتجات مطابقة</p>}
      </div>
    </form>
  );
}
