"use client";

import { useActionState, useEffect, useRef, useMemo, useState, type ChangeEvent } from "react";
import { assignStockToRep, type RepStockTransferState } from "./actions";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { ProductThumb, type PickableProduct } from "@/components/reps/ProductQuickPicker";
import { REP_LOAD_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { RepTraderContact } from "@/lib/rep-merchants";

export interface AssignStockProductOption extends PickableProduct {
  requiresChoice:boolean;
  /** Non-variant warehouse stock — a phone-variant or device-color-combo
   * product's stock lives per-option on variantOptions[].stock /
   * deviceColorVariantOptions[].stock instead. */
  warehouseStock: number;
}

interface AssignStockFormProps {
  demand: Record<string,number>;
  repId: string;
  products: AssignStockProductOption[];
  /** This rep's known traders (real merchants + login-less ones already
   * quick-added from a past sale/customer-order) — same source NewSaleForm
   * uses (getRepTraderContactsForSaleForm). Picking one here carries its
   * stable merchantId straight through to submission (see handlePickTrader)
   * instead of re-resolving identity by phone text — the admin can still
   * type an unlisted name+phone freely for a brand-new trader, which the
   * server then resolves/creates via the same shared helper. */
  traderContacts: RepTraderContact[];
}

interface TransferLine {
  productId: string;
  variantId: string | null;
  deviceColorVariantId: string | null;
  label: string;
  optionLabel: string | null;
  sku: string;
  quantity: number;
  maxStock: number;
  thumbnailUrl: string | null;
  thumbnailAlt: string | null;
}

const initialState: RepStockTransferState = {};

function lineKey(productId: string, variantId: string | null, deviceColorVariantId: string | null): string {
  return `${productId}:${variantId ?? ""}:${deviceColorVariantId ?? ""}`;
}

/** Multi-line transfer form (warehouse → rep car) — reuses the same
 * search/thumbnail/detail product picker as the rep-facing forms. Every
 * product added in one submission becomes one RepStockTransferBatch with
 * one StockMovement per line, printable as a single combined invoice. No
 * customer/order context, so callers never populate colorOptions here (see
 * repStockTransferBatchSchema for the same reasoning) — only variantId /
 * deviceColorVariantId.
 *
 * loadType=CUSTOMER_ORDER additionally requires a resolvable Merchant
 * identity — either an existing trader picked from traderContacts (stable
 * merchantId, submitted directly) or a name+phone the server can
 * resolve/create one from (see assignStockToRep) — enforced client-side via
 * hasMerchantIdentity purely so the submit button reflects it early; the
 * server never trusts this and re-validates independently. loadType=
 * CAR_STOCK never touches any of this — no merchant/customer identity is
 * required or read for a plain warehouse-to-car transfer. */
export function AssignStockForm({ demand, repId, products, traderContacts }: AssignStockFormProps) {
  const action = assignStockToRep.bind(null, repId);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [lines, setLines] = useState<TransferLine[]>([]);
  const [loadType, setLoadType] = useState<string>(REP_LOAD_TYPES.CAR_STOCK);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerPicked, setCustomerPicked] = useState(false);
  // The stable identity this submission will carry — set ONLY by picking an
  // existing trader below, cleared the moment the admin edits the name or
  // phone (typing after a pick means "this isn't that trader anymore", so
  // the server must fall back to resolving/creating by name+phone instead
  // of silently keeping a now-stale merchantId — see requirement J). Never
  // set from typed text alone; only handlePickTrader ever sets it.
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null);
  const isCustomerOrder = loadType === REP_LOAD_TYPES.CUSTOMER_ORDER;
  // A CUSTOMER_ORDER must resolve to a real Merchant identity one way or
  // another — either an existing trader was picked (selectedMerchantId), or
  // there's a phone long enough for the server to resolve/create one (same
  // floor createRepSale enforces on its own required customerPhone). Mirrors
  // assignStockToRep's own server-side rule exactly, just client-side so the
  // submit button reflects it before the round trip.
  const hasMerchantIdentity = Boolean(selectedMerchantId) || customerPhone.trim().length >= 7;

  function handleCustomerNameChange(event: ChangeEvent<HTMLInputElement>) {
    setCustomerName(event.target.value);
    setCustomerPicked(false);
    setSelectedMerchantId(null);
  }

  function handleCustomerPhoneChange(event: ChangeEvent<HTMLInputElement>) {
    setCustomerPhone(event.target.value);
    setSelectedMerchantId(null);
  }

  const filteredTraders = useMemo(() => {
    if (customerPicked) return [];
    const query = customerName.trim().toLowerCase();
    if (!query) return [];
    return traderContacts.filter((trader) => trader.name.toLowerCase().includes(query) || trader.phone.includes(query)).slice(0, 8);
  }, [customerName, traderContacts, customerPicked]);

  function handlePickTrader(trader: RepTraderContact) {
    setCustomerName(trader.name);
    setCustomerPhone(trader.phone);
    setCustomerPicked(true);
    setSelectedMerchantId(trader.id);
  }

  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AssignStockProductOption | null>(null);
  const matches = products.filter(p => search.trim() && [p.name, p.nameAr, p.sku].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const groups = new Map<string, TransferLine[]>();
  for (const line of lines) {
    const group = groups.get(line.productId) ?? [];
    group.push(line);
    groups.set(line.productId, group);
  }
  function handleRemoveLine(productId: string, variantId: string | null, deviceColorVariantId: string | null) {
    setLines((prev) => prev.filter((line) => lineKey(line.productId, line.variantId, line.deviceColorVariantId) !== lineKey(productId, variantId, deviceColorVariantId)));
  }

  function handleQuantityChange(productId: string, variantId: string | null, deviceColorVariantId: string | null, value: string) {
    const quantity = Math.max(1, Math.floor(Number(value) || 1));
    setLines((prev) =>
      prev.map((line) =>
        lineKey(line.productId, line.variantId, line.deviceColorVariantId) === lineKey(productId, variantId, deviceColorVariantId) ? { ...line, quantity: Math.min(line.maxStock, quantity) } : line,
      ),
    );
  }

  const [suggesting,setSuggesting]=useState(false);
  const suggestions=products.filter(p=>(demand[p.id]??0)>0);
  function refill(){
    const next=[...lines];
    for(const product of suggestions){
      if(groups.has(product.id) || next.length>=500) continue;
      const choices=optionsFor(product,[]);
      const choice=choices[0];
      if(choices.length!==1 || !choice?.maxStock)continue;
      next.push({...choice,quantity:Math.min(choice.maxStock,demand[product.id]??0)});
    }
    setLines(next);
    setSuggesting(true);
  }

  const itemsJson = useMemo(
    () =>
      JSON.stringify(
        lines.map((line) => ({
          productId: line.productId,
          variantId: line.variantId,
          deviceColorVariantId: line.deviceColorVariantId,
          quantity: line.quantity,
        })),
      ),
    [lines],
  );

  return (
    <form action={formAction} className="flex w-full max-w-4xl flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <input type="hidden" name="items" value={itemsJson} />
      <input type="hidden" name="loadType" value={loadType} />
      {isCustomerOrder && <input type="hidden" name="customerName" value={customerName} />}
      {isCustomerOrder && <input type="hidden" name="customerPhone" value={customerPhone} />}
      {isCustomerOrder && selectedMerchantId && <input type="hidden" name="merchantId" value={selectedMerchantId} />}

      <div>
        <p className="mb-1.5 text-sm font-medium text-neutral-bg/80">نوع التحميل</p>
        <div role="radiogroup" aria-label="نوع التحميل" className="flex gap-2">
          {[
            { value: REP_LOAD_TYPES.CAR_STOCK, label: "مخزون سيارة" },
            { value: REP_LOAD_TYPES.CUSTOMER_ORDER, label: "طلبية زبون" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={loadType === option.value}
              onClick={() => setLoadType(option.value)}
              className={cn(
                "flex-1 rounded-card border px-4 py-2 text-sm transition-colors",
                loadType === option.value
                  ? "border-gold-champagne/60 bg-gold-champagne/10 text-gold-champagne"
                  : "border-navy-soft text-neutral-bg/70 hover:border-gold-champagne/30",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isCustomerOrder && (
        <div>
          <Input
            label="اسم الزبون"
            value={customerName}
            onChange={handleCustomerNameChange}
            placeholder="مثال: أحمد محمد"
            autoComplete="off"
            required
          />
          {filteredTraders.length > 0 && (
            <div className="mt-1 max-h-56 overflow-y-auto rounded-card border border-navy-soft">
              <div className="flex flex-col divide-y divide-navy-soft">
                {filteredTraders.map((trader) => (
                  <button
                    key={trader.id}
                    type="button"
                    onClick={() => handlePickTrader(trader)}
                    className="flex items-center justify-between px-3 py-2 text-start text-sm hover:bg-navy-deep"
                  >
                    <span className="text-neutral-bg">{trader.name}</span>
                    <span className="text-xs text-neutral-bg/50">{trader.phone}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {isCustomerOrder && (
        <div>
          <Input
            label={selectedMerchantId ? "هاتف الزبون" : "هاتف الزبون (مطلوب إن لم تختر تاجراً من القائمة)"}
            value={customerPhone}
            onChange={handleCustomerPhoneChange}
            placeholder="مثال: 0599999999"
          />
          {selectedMerchantId ? (
            <p className="mt-1 text-xs text-emerald-500">✓ سيتم ربط الطلبية بالتاجر: {customerName}</p>
          ) : (
            <p className="mt-1 text-xs text-neutral-bg/50">لم يتم اختيار تاجر من القائمة — سيتم إنشاء/استخدام تاجر بحسب رقم الهاتف أعلاه.</p>
          )}
        </div>
      )}

      {!isCustomerOrder && <section className="space-y-2 rounded-2xl border border-navy-soft p-4">
        <Button type="button" variant="outline" disabled={isPending || !suggestions.length} onClick={refill}>تعبئة حسب مبيعات آخر ٧ أيام ({suggestions.length})</Button>
        <p className="text-xs leading-6">نخصم المردود والتعبئات اللاحقة من المبيعات. بنودك الحالية محفوظة. راجع الكميات قبل التخصيص.</p>
        {suggesting && <div className="max-h-64 overflow-auto divide-y">{suggestions.map(p=>{
          const left=(demand[p.id]??0)-sum(groups.get(p.id)??[]);
          if(left<=0)return null;
          const stock=optionsFor(p,[]).reduce((n,o)=>n+o.maxStock,0);
          return <button key={p.id} type="button" disabled={!stock} className="flex w-full justify-between gap-2 py-3 text-start text-sm" onClick={()=>setEditing(p)}>
            <span>{p.nameAr||p.name} · {p.sku} · متبقي {left}</span><strong>{stock?"توزيع الكمية ←":"نفد بالمستودع"}</strong></button>
        })}</div>}
      </section>}
      <div>
        <Input label="إضافة صنف" placeholder="ابحث باسم المنتج أو رمزه…" value={search} onChange={e => setSearch(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
        {search.trim() && <div className="mt-2 max-h-64 divide-y overflow-y-auto rounded-xl border">
          {!matches.length && <p className="p-3 text-sm">لا توجد نتائج</p>}
          {matches.map(p => <button key={p.id} type="button" onClick={() => setEditing(p)}
            className="flex w-full items-center gap-3 p-3 text-start text-sm hover:bg-cyan-50">
            <ProductThumb product={p} className="h-10 w-10" />
            <span>{p.nameAr || p.name}<small className="block text-slate-500">{p.sku}</small></span>
            <span className="ms-auto font-bold text-cyan-800">{groups.has(p.id) ? "تعديل" : "+ إضافة"}</span>
          </button>)}
        </div>}
      </div>
      {editing && <LoadPicker product={editing} existing={groups.get(editing.id) ?? []} close={() => setEditing(null)}
        apply={rows => {
          setLines(prev => [...prev.filter(l => l.productId !== editing.id), ...rows]);
          setSearch("");
          setEditing(null);
        }} />}
      {lines.length > 0 && <div className="space-y-3">
        <div className="flex justify-between rounded-xl bg-chrome p-4 font-bold text-white" aria-live="polite">
          <span>المنتجات ({groups.size}) · {lines.length} / 500 سطر</span><span>إجمالي الحمولة {sum(lines)} قطعة</span>
        </div>
        {Array.from(groups, ([id, rows]) => <div key={id} className="divide-y rounded-xl border px-3">
          <div className="flex flex-wrap items-center gap-2 py-3 text-sm font-bold">
            <span>{rows[0]?.label} · {rows[0]?.sku}</span>
            <span className="text-cyan-800">المجموع {sum(rows)} قطعة</span>
            <button type="button" className="ms-auto rounded-lg bg-cyan-50 p-2 text-cyan-900" onClick={() => setEditing(products.find(p => p.id === id) ?? null)}>+ تعديل الأصناف</button>
          </div>
          {rows.map((line) => (
            <div key={lineKey(line.productId, line.variantId, line.deviceColorVariantId)} className="flex flex-wrap items-center gap-3 py-3 first:pt-3 last:pb-3">
              <ProductThumb product={{ ...line, name: line.label }} className="h-10 w-10" />
              <div className="min-w-[8rem] flex-1">
                <p className="text-sm text-neutral-bg">
                  {line.label}
                  {line.optionLabel && <span> — {line.optionLabel}</span>}
                </p>
                <p className="text-xs text-neutral-bg/50">{line.sku} — المتوفر: {line.maxStock}</p>
              </div>
              <div className="w-20">
                <Input
                  type="number"
                  min={1}
                  max={line.maxStock}
                  value={line.quantity}
                  onFocus={event => event.target.select()}
                  onChange={(event) => handleQuantityChange(line.productId, line.variantId, line.deviceColorVariantId, event.target.value)}
                  aria-label="الكمية"
                />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => handleRemoveLine(line.productId, line.variantId, line.deviceColorVariantId)}>
                حذف
              </Button>
            </div>
          ))}
        </div>)}
      </div>}

      {lines.length>500 && <p role="alert">الحد 500 سطر لكل حمولة</p>}
      <Textarea name="notes" label="ملاحظات / السبب (اختياري)" rows={3} />

      {state.error && (
        <p className="text-sm text-rose-600" role="alert">
          {state.error}
        </p>
      )}

      <Button
        type="submit"
        disabled={isPending || lines.length>500 || lines.length === 0 || (isCustomerOrder && (customerName.trim().length < 2 || !hasMerchantIdentity))}
      >
        {isPending && <Spinner />}
        {isPending ? "جارٍ الحفظ..." : `تخصيص المخزون${lines.length > 0 ? ` · ${sum(lines)} قطعة` : ""}`}
      </Button>
    </form>
  );
}

function sum(rows: TransferLine[]) {
  return rows.reduce((total, row) => total + row.quantity, 0);
}

function optionsFor(product:AssignStockProductOption, existing:TransferLine[]){
    function row(variantId: string | null, deviceColorVariantId: string | null, optionLabel: string | null, stock = 0): TransferLine {
      return {
        productId: product.id, label: product.nameAr || product.name, sku: product.sku,
        thumbnailUrl: product.thumbnailUrl, thumbnailAlt: product.thumbnailAlt,
        variantId, deviceColorVariantId, optionLabel, maxStock: Math.max(0, stock),
        quantity: existing.find(l => l.variantId === variantId && l.deviceColorVariantId === deviceColorVariantId)?.quantity ?? 0,
      };
    }
    if (product.deviceColorVariantOptions?.length) return product.deviceColorVariantOptions.map(c =>
      row(null, c.id, [c.brandLabel, c.modelLabel, c.colorLabel].join(" / "), c.stock));
    if (product.variantOptions?.length) return product.variantOptions.map(v => row(v.id, null, v.label, v.stock));
    return product.requiresChoice ? [] : [row(null, null, null, product.warehouseStock)];
}

function LoadPicker({ product, existing, apply, close }: {
  product: AssignStockProductOption;
  existing: TransferLine[];
  apply: (rows: TransferLine[]) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { node.close(); document.body.style.overflow = old; };
  }, []);
  const [rows, setRows] = useState(() => optionsFor(product,existing));
  const normalize = (s: string) => s.toLowerCase().replace(/[\s/-]/g, "");
  const filtered = rows.filter(r => normalize(r.optionLabel || r.label).includes(normalize(query)));
  const selected = rows.filter(r => r.quantity > 0);
  function setQty(row: TransferLine, n: number) {
    setRows(prev => prev.map(r => r === row ? { ...r, quantity: Math.max(0, Math.min(Math.floor(n) || 0, r.maxStock)) } : r));
  }
  return <dialog ref={dialog} aria-label="اختيار أصناف التحميل" onCancel={close}
    onKeyDown={e => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}
    className="m-auto open:flex max-h-[90dvh] w-[min(96vw,570px)] max-w-none flex-col overflow-hidden rounded-3xl bg-white p-0 text-chrome shadow-2xl backdrop:bg-chrome/65">
    <div className="space-y-3 border-b p-4">
      <div className="flex items-center gap-3">
        <ProductThumb product={product} className="h-14 w-14" />
        <div className="font-bold">{product.nameAr || product.name}<small className="block text-slate-500">{product.sku}</small></div>
        <button type="button" aria-label="إغلاق" onClick={close} className="ms-auto h-10 w-10 rounded-full bg-slate-100 text-xl">×</button>
      </div>
      {rows[0]?.optionLabel && <Input type="text" aria-label="بحث في الأصناف" placeholder="ابحث بالماركة أو الموديل أو اللون…" value={query} onChange={e => setQuery(e.target.value)} />}
    </div>
    <div className="min-h-0 divide-y overflow-y-auto overscroll-contain">
      {!filtered.length && <p className="p-5 text-center">لا توجد نتائج مطابقة</p>}
      {filtered.map(r => {
        const name = r.optionLabel || r.label;
        return <div key={lineKey(product.id, r.variantId, r.deviceColorVariantId)} className={cn("flex items-center justify-between gap-2 px-3 py-3", r.quantity > 0 && "bg-cyan-50")}>
          <div className="text-sm font-semibold"><bdi>{name}</bdi><p className="text-xs text-slate-600">المتوفر {r.maxStock}</p></div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className="h-10 w-10 rounded-xl border bg-white text-xl disabled:opacity-30" aria-label={"إنقاص " + name} disabled={!r.quantity} onClick={() => setQty(r, r.quantity - 1)}>−</button>
            <input type="number" inputMode="numeric" min={0} max={r.maxStock} disabled={!r.maxStock} aria-label={"كمية " + name}
              className="h-10 w-14 rounded-lg border text-center font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              value={r.quantity} onFocus={e => e.target.select()} onChange={e => setQty(r, Number(e.target.value))}/>
            <button type="button" className="h-10 w-10 rounded-xl bg-chrome text-xl text-white disabled:opacity-30" aria-label={"زيادة " + name} disabled={r.quantity >= r.maxStock} onClick={() => setQty(r, r.quantity + 1)}>+</button>
          </div>
        </div>;
      })}
    </div>
    <div className="space-y-3 border-t p-4">
      <p aria-live="polite" className="flex justify-between text-sm font-bold"><span>الأصناف المحددة ({selected.length})</span><span>المجموع {sum(rows)} قطعة</span></p>
      <Button type="button" className="w-full" disabled={(!existing.length && !selected.length) || rows.some(r => r.quantity > r.maxStock)} onClick={() => apply(selected)}>
        {existing.length && !selected.length ? "إزالة المنتج من الحمولة" : "تم"}
      </Button>
    </div>
  </dialog>;
}
