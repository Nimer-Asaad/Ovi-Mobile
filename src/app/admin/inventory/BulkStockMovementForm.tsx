"use client";

import Link from "next/link";
import { memo, useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBulkStockMovement } from "./actions";
import { ProductThumb } from "@/components/reps/ProductQuickPicker";
import { MANUAL_STOCK_MOVEMENT_TYPES, PRODUCT_VARIANT_MODES, PRODUCT_INVENTORY_TRACKING_MODES, VARIANT_ALLOCATION_STATUSES } from "@/lib/constants";
import type { AdjustStockProductOption as Product } from "./adjustCascades";

interface Target {
  key: string;
  product: Product;
  variantId: string | null;
  deviceColorVariantId: string | null;
  brand: string;
  model: string;
  color: string;
  stock: number;
  inactive: boolean;
}

function digits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15));
}

function normalize(value: string) {
  return digits(value).toLowerCase().replace(/[\u064b-\u065fـ]/g, "").replace(/[أإآ]/g, "ا").replace(/[\s_\-/]+/g, "");
}

function targets(product: Product): Target[] {
  const base = { product, brand: "", color: "", inactive: false, variantId: null, deviceColorVariantId: null };
  if (product.inventoryTrackingMode === PRODUCT_INVENTORY_TRACKING_MODES.DEVICE_MODEL_COLOR) {
    return product.deviceComboChoices.map(c => ({
      ...base, key: product.id + ":c:" + c.id, deviceColorVariantId: c.id, stock: c.stock,
      brand: c.brandLabel, model: c.modelLabel, color: c.colorLabel, inactive: !c.isActive,
    }));
  }
  if (product.variantMode === PRODUCT_VARIANT_MODES.PHONE_COMPATIBILITY) {
    return product.variantChoices.map(v => ({
      ...base, key: product.id + ":v:" + v.id, variantId: v.id, stock: v.stock,
      brand: v.brandLabel, model: v.modelLabel, inactive: !v.isActive,
    }));
  }
  return [{ ...base, key: product.id, model: product.nameAr || product.name, stock: product.stock }];
}

const field = "min-w-0 rounded-xl border border-navy-soft bg-navy-deep px-3 py-2.5 text-sm text-neutral-bg";
const panel = "min-w-0 rounded-2xl border border-navy-soft bg-white p-3 shadow-sm sm:p-4";
const teal = "bg-teal-700 text-white hover:bg-teal-800";
const limit = 2147483647;
const maxQty = (row: Target, out: boolean) => out ? row.stock : limit - row.stock;
const label = (row: Target) => [row.brand, row.model, row.color].filter(Boolean).join(" · ");

const QuantityRow = memo(function QuantityRow({ row, quantity, out, mixed, change }: {
  row: Target; quantity: number; out: boolean; mixed: boolean; change: (key: string, qty: number) => void;
}) {
  const max = maxQty(row, out);
  const invalid = quantity > max;
  const step = "h-9 w-7 text-xl font-bold text-cyan-800 hover:bg-cyan-50 disabled:opacity-30 sm:w-9";
  return <tr data-key={row.key} className={invalid ? "bg-rose-50" : quantity ? "bg-cyan-50" : "hover:bg-slate-50"}>
    <td className="py-2 ps-2 text-start">
      <bdi className="font-bold">{row.model}</bdi>
      <div className="text-xs text-slate-600">{[row.brand, !mixed && row.color, row.inactive && "معطّل"].filter(Boolean).join(" · ")}</div>
    </td>
    <td>{row.stock}</td>
    <td>
      <div dir="ltr" className="inline-flex items-center overflow-hidden rounded-lg border border-navy-soft bg-white focus-within:ring-2 focus-within:ring-teal-500">
        <button type="button" tabIndex={-1} className={step} disabled={!quantity} aria-label={"إنقاص " + label(row)} onClick={() => change(row.key, quantity - 1)}>−</button>
        <input aria-label={"كمية " + label(row)} aria-invalid={invalid} inputMode="numeric" data-qty
          className="h-9 w-10 rounded-md border border-navy-soft bg-navy-deep text-center font-bold sm:w-16"
          disabled={max <= 0 && !quantity} placeholder="0" value={quantity || ""}
          onFocus={event => event.currentTarget.select()}
          onChange={event => {
            const value = digits(event.target.value.trim());
            if (/^\d{0,10}$/.test(value)) change(row.key, Number(value));
          }} />
        <button type="button" tabIndex={-1} className={step} disabled={quantity >= max} aria-label={"زيادة " + label(row)} onClick={() => change(row.key, quantity + 1)}>+</button>
      </div>
    </td>
    <td className={invalid ? "font-bold text-rose-700" : quantity ? "font-bold text-cyan-800" : "text-slate-500"}>{row.stock + (out ? -quantity : quantity)}</td>
  </tr>;
});

export function BulkStockMovementForm({ owner, products, direction, warehouse }: {
  owner:string; products: Product[]; direction: string; warehouse?: string;
}) {
  const out = direction === MANUAL_STOCK_MOVEMENT_TYPES.STOCK_OUT;
  const actionName = out ? "الإخراج" : "الإدخال";
  const [state, action, pending] = useActionState(createBulkStockMovement.bind(null, direction), {});
  const router = useRouter();
  const [productId, setProductId] = useState("");
  const [query, setQuery] = useState("");
  const [finding, setFinding] = useState(true);
  const [filter, setFilter] = useState("");
  const [brand, setBrand] = useState("");
  const [notes, setNotes] = useState("");
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [edited, setEdited] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const modelSearch = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const selected = products.find(p => p.id === productId);
  const data = useMemo(() => products.map(p => ({
    product: p, rows: targets(p), sku: normalize(p.sku), text: normalize([p.sku,p.name,p.nameAr].join(" ")),
  })), [products]);
  const draftKey="ovi:draft:"+owner+":"+direction;
  const [draftId,setDraftId]=useState("");
  const [saved,setSaved]=useState<{id:string;amounts:Record<string,number>;notes:string}|null>(null);
  const [warning,setWarning]=useState("");
  useEffect(()=>{
    try{
      const v=JSON.parse(localStorage.getItem(draftKey)||"null");
      if(v && Date.now()-v.time<86400000 && typeof v.notes==="string" && v.amounts && typeof v.id==="string")setSaved(v);
      else localStorage.removeItem(draftKey);
    }catch{setWarning("التخزين المحلي غير متاح")}
  },[draftKey]);
  function forget(){
    setSaved(null);setDraftId("");
    try{localStorage.removeItem(draftKey)}catch{setWarning("تعذر حذف المسودة")}
  }
  function restore(){
    if(!saved || ((notes||Object.keys(amounts).length)&&!confirm("استبدال المدخلات الحالية بالمسودة؟")))return;
    const keys=new Set(data.flatMap(p=>p.rows.map(row=>row.key)));
    const entries=Object.entries(saved.amounts).filter(([k,n])=>keys.has(k)&&Number.isSafeInteger(n)&&n>0);
    if(entries.length!==Object.keys(saved.amounts).length)setWarning("بعض الأصناف لم تعد موجودة، راجع القائمة قبل التأكيد");
    setAmounts(Object.fromEntries(entries));setNotes(saved.notes);setDraftId(saved.id);setSaved(null);setEdited(true);
  }
  useEffect(()=>{
    if(!draftId)return;
    try{
      if(!Object.keys(amounts).length&&!notes)localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey,JSON.stringify({id:draftId,notes,amounts,time:Date.now()}));
    }catch{setWarning("تعذر حفظ المسودة على هذا الجهاز")}
  },[draftKey,draftId,amounts,notes]);
  const matches = useMemo(() => {
    const term = normalize(query);
    return data.filter(item => item.text.includes(term)).sort((a,b) =>
      Number(b.sku === term) - Number(a.sku === term) || Number(b.product.isActive) - Number(a.product.isActive));
  }, [data, query]);
  const rows = data.find(item => item.product.id === productId)?.rows ?? [];
  const mixed = rows.length > 0 && rows.every(row => ["مشكل","mixed","assorted"].includes(normalize(row.color)));
  const plain = rows.length === 1 && rows[0]?.key === productId;
  const brands = [...new Set(rows.map(row => row.brand).filter(Boolean))];
  const unready = selected?.variantMode === PRODUCT_VARIANT_MODES.PHONE_COMPATIBILITY && selected.variantAllocationStatus !== VARIANT_ALLOCATION_STATUSES.READY;
  const terms = filter.trim().split(/\s+/).map(normalize);
  const visible = rows.filter(row => (!brand || brand === row.brand) && (!filter || terms.every(term => normalize(label(row)).includes(term))));
  const groups = useMemo(() => data.map(({product,rows}) => {
    const chosen = rows.filter(row => amounts[row.key]);
    return {product, chosen, total: chosen.reduce((sum,row) => sum + (amounts[row.key] ?? 0), 0)};
  }).filter(g => g.total), [data, amounts]);
  const lines = groups.flatMap(group => group.chosen);
  const total = groups.reduce((sum,g) => sum + g.total,0);
  const invalid = lines.some(row => (amounts[row.key] ?? 0) > maxQty(row,out));
  const items = lines.map(row => ({
    productId: row.product.id, variantId: row.variantId, deviceColorVariantId: row.deviceColorVariantId, quantity: amounts[row.key] ?? 0,
  }));

  const change = useCallback((key: string, qty: number) => {
    setFinding(false);
    setEdited(true);
    setAmounts(prev => {
      const next = {...prev};
      if (qty) next[key] = qty;
      else delete next[key];
      return next;
    });
  }, []);

  function focusSearch() {
    setFinding(true);
    search.current?.focus();
    search.current?.select();
  }
  function focusQuantity(after?: HTMLInputElement) {
    const fields = Array.from(table.current?.querySelectorAll<HTMLInputElement>("input[data-qty]:enabled") ?? []);
    const next = fields[after ? fields.indexOf(after) + 1 : 0];
    if (next) {
      next.focus({ preventScroll: true });
      next.scrollIntoView({block:"nearest"});
      next.select();
    } else if (after) focusSearch();
  }
  function pick(product: Product, key?: string) {
    setProductId(product.id);
    setFilter("");
    setBrand("");
    setFinding(false);
    setQuery("");
    requestAnimationFrame(() => {
      if (table.current) table.current.scrollTop = 0;
      const target = key && table.current?.querySelector<HTMLInputElement>('[data-key="' + CSS.escape(key) + '"] input');
      if (target) { target.focus(); target.select(); }
      else if (modelSearch.current) modelSearch.current.focus();
      else focusQuantity();
    });
  }
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) search.current?.focus();
  }, []);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key === "F2" && !pending) { event.preventDefault(); focusSearch(); }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [pending]);
  useEffect(() => {
    if (state.success) {
      if(draftId)forget();
      setAmounts({});
      setNotes("");
      setProductId("");
      setQuery("");
      setEdited(false);
      focusSearch();
      router.refresh();
    }
    // Reset only on a fresh server response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state,router]);

  return <div className="min-w-0 space-y-4">
    {warehouse && <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl text-chrome sm:text-2xl">حركة المخزون</h2>
      <div className="flex rounded-xl border border-navy-soft bg-white p-1 text-sm font-bold">
        {[[false,"إدخال","receive"],[true,"إخراج","issue"]].map(([issue,title,path]) =>
          <Link key={String(path)} href={"/admin/inventory/"+path} aria-current={out === issue ? "page" : undefined}
            onClick={event => {
              if (pending || out === issue || (!draftId && lines.length && !window.confirm("تغيير نوع الحركة يمسح القائمة الحالية دون حفظها. هل تريد المتابعة؟"))) event.preventDefault();
            }} className={"rounded-lg px-6 py-2 " + (out === issue ? teal : "text-slate-600")}>{title}</Link>)}
      </div>
      <span className="text-sm font-semibold text-slate-600">المستودع · <bdi>{warehouse}</bdi></span>
    </div>}
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {saved ? <><button disabled={pending} type="button" className={teal+" rounded-xl px-4 py-2"} onClick={restore}>استرجاع مسودة {actionName} ({Object.keys(saved.amounts).length} سطر)</button>
      <button disabled={pending} type="button" onClick={forget}>حذف المسودة</button></> :
      <label className="flex items-center gap-2"><input type="checkbox" disabled={pending} checked={!!draftId} onChange={e=>e.target.checked?setDraftId(crypto.randomUUID()):forget()}/>حفظ تلقائي لهذه الحركة على هذا الجهاز لمدة ٢٤ ساعة</label>}
      {warning && <span role="alert">{warning}</span>}
    </div>
    <fieldset disabled={pending} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,32%)]">
      <section className={panel + " space-y-3"}>
        <div className="relative">
          <input ref={search} type="search" aria-label="بحث الأصناف" placeholder="ابحث باسم الصنف أو الكود" value={query}
            className={field + " w-full pe-14"} onFocus={() => setFinding(true)}
            onChange={e => { setQuery(e.target.value); setFinding(true); }}
            onKeyDown={e => {
              if (e.key === "Escape") { setFinding(!selected); setQuery(""); }
              if (e.key === "Enter" && query.trim() && matches[0]?.product.isActive) { e.preventDefault(); pick(matches[0].product); }
            }} />
          <kbd className="pointer-events-none absolute end-3 top-2 rounded-md border border-navy-soft px-2 py-1 text-xs text-slate-500">F2</kbd>
        </div>
        {finding && <div className={selected ? "max-h-48 overflow-y-auto" : "max-h-[56vh] overflow-y-auto"}>
          {!matches.length && <p className="p-4 text-center text-sm">لا توجد نتائج</p>}
          {matches.map(({product:p, rows},i) => <button type="button" key={p.id} disabled={!p.isActive} onClick={()=>pick(p)}
            className={"flex w-full items-center gap-3 rounded-lg border-b border-navy-soft px-2 py-2 text-start hover:bg-cyan-50 disabled:opacity-50 "+(i===0 && query ? "bg-cyan-50":"")}>
            <ProductThumb product={p} className="h-10 w-10"/>
            <span className="min-w-0 flex-1 text-sm font-bold">{p.nameAr || p.name}<bdi className="block text-xs text-slate-500">{p.sku}</bdi></span>
            <span className="text-sm text-slate-600">{p.isActive ? "المتوفر " + rows.reduce((n,r)=>n+r.stock,0) : "غير مفعّل"}</span>
          </button>)}
        </div>}
        {selected && <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
            <ProductThumb product={selected} className="h-12 w-12"/>
            <div className="min-w-0 flex-1"><h3 className="font-extrabold">{selected.nameAr || selected.name}</h3><bdi className="text-xs text-slate-600">{selected.sku}</bdi></div>
            {mixed && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">مشكّل</span>}
            <button type="button" onClick={focusSearch} className="rounded-lg border border-navy-soft px-3 py-2 text-sm font-bold text-cyan-800">تغيير</button>
          </div>
          {unready ? <p className="text-amber-700">اعتمد توزيع مخزون الموديلات أولًا.</p> : <>
            {!plain && <div className="flex flex-wrap gap-2">
              <input ref={modelSearch} className={field+" w-44 flex-1"} type="search" aria-label="بحث الموديلات"
                placeholder={mixed || !rows.some(r=>r.color) ? "ابحث عن الموديل" : "ابحث عن الموديل أو اللون"}
                value={filter} onFocus={()=>setFinding(false)} onChange={e=>setFilter(e.target.value)}
                onKeyDown={e=>{if(e.key==="Enter") focusQuantity();}}/>
              {brands.length > 1 && <div className="flex max-w-full gap-1 overflow-x-auto">
                {["",...brands].map(b=><button key={b} type="button" aria-pressed={brand===b} onClick={()=>setBrand(b)}
                  className={"whitespace-nowrap rounded-lg border border-navy-soft px-3 py-2 text-sm font-bold "+(brand===b?teal:"")}>{b || "الكل"}</button>)}
              </div>}
            </div>}
            <div ref={table} className="max-h-[49vh] scroll-pt-12 overflow-auto rounded-xl border border-navy-soft" onFocus={()=>setFinding(false)}
              onKeyDown={event=>{
                if(event.key==="Enter" && event.target instanceof HTMLInputElement) { event.preventDefault(); focusQuantity(event.target); }
              }}>
              <table className="w-full text-center text-xs tabular-nums sm:text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100"><tr>
                  <th className="py-3 ps-2 text-start">{plain ? "الصنف" : "الموديل"}</th>
                  <th>المتوفر</th><th>الكمية</th><th>{out ? "المتبقي" : "بعد الإدخال"}</th>
                </tr></thead>
                <tbody className="divide-y divide-navy-soft">
                  {visible.map(row=><QuantityRow key={row.key} row={row} out={out} mixed={mixed} quantity={amounts[row.key] || 0} change={change} />)}
                </tbody>
              </table>
              {!visible.length && <p className="p-4 text-center text-sm">لا توجد موديلات مطابقة</p>}
            </div>
            <p className="text-xs text-slate-500">Enter للسطر التالي · F2 لصنف آخر · صفر لحذف الكمية</p>
          </>}
        </>}
      </section>
      <aside className={panel+" space-y-4 xl:sticky xl:top-20"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg">مراجعة {actionName}</h2>
          <span className="text-xs text-slate-600">{groups.length} أصناف · {lines.length} / 500 سطر</span>
        </div>
        {!lines.length && <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-600">اكتب الكمية بجانب الموديل لإضافته هنا</p>}
        <div className="max-h-[36vh] space-y-2 overflow-y-auto">
          {groups.map(({product,chosen,total}) => <div key={product.id} className="rounded-xl border border-navy-soft">
            <button type="button" className="flex w-full justify-between gap-2 rounded-t-xl bg-slate-50 p-2 text-start text-sm font-bold" onClick={()=>pick(product)}>
              <span>{product.nameAr || product.name} <bdi className="text-xs text-slate-500">{product.sku}</bdi></span>
              <span className="shrink-0 text-cyan-800">{total} قطعة</span>
            </button>
            {chosen.map(row=><div key={row.key} className="flex items-center gap-2 px-2 text-sm">
              <button type="button" onClick={()=>pick(product,row.key)} className="min-w-0 flex-1 py-2 text-start hover:underline">
                <bdi>{row.key === product.id ? "الكمية" : label(row)}</bdi>
                {(amounts[row.key] ?? 0) > maxQty(row,out) && <span className="block text-xs text-rose-700">تجاوز الحد المتاح</span>}
              </button>
              <strong>{amounts[row.key]}</strong>
              <button type="button" aria-label={"حذف "+label(row)} onClick={()=>change(row.key,0)}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:text-rose-600">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
              </button>
            </div>)}
          </div>)}
        </div>
        <p aria-live="polite" className="flex items-center justify-between border-y border-navy-soft py-3 font-bold">إجمالي القطع <strong className="text-2xl text-cyan-800">{total}</strong></p>
        <form action={action} className="space-y-3">
          <input type="hidden" name="draftId" value={draftId}/>
          <input type="hidden" name="items" value={JSON.stringify(items)}/>
          <label className="block text-sm">ملاحظات (اختياري)
            <textarea className={field+" mt-2 w-full"} name="notes" rows={2} maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)}/>
          </label>
          {invalid && <p role="alert" className="text-sm text-rose-700">راجع الكميات التي تجاوزت الحد المتاح.</p>}
          {lines.length > 500 && <p role="alert" className="text-sm text-rose-700">الحد 500 سطرًا للحركة الواحدة. احذف السطور الزائدة قبل التأكيد.</p>}
          {state.error && <p role="alert" className="whitespace-pre-line text-sm text-rose-700">{state.error}</p>}
          {!edited && state.success && <p role="status" className="text-sm text-emerald-700">{state.success}</p>}
          <button type="submit" disabled={pending || !lines.length || invalid || lines.length > 500}
            className={teal+" w-full rounded-xl py-3 text-base font-extrabold disabled:opacity-50"}>
            {pending ? "جارٍ الحفظ…" : "تأكيد "+actionName}
          </button>
        </form>
      </aside>
    </fieldset>
  </div>;
}
