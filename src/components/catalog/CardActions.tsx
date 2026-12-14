"use client";

import type { CatalogPath } from "@/lib/product-filter-url";
import { useState, useTransition } from "react";
import { CatalogLink } from "./CatalogLink";
import { addToCart, removeCartItem, updateCartItemQuantity } from "@/app/cart/actions";
import { useShopping, type CartLine } from "@/components/cart/ShoppingProvider";
import { ProductThumbnail } from "./ProductThumbnail";
import { ProductImagePlaceholder } from "./ProductImagePlaceholder";
import type { CartEligibility } from "@/lib/cart";
import type { ReactNode } from "react";

const control = "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-chrome text-white transition hover:bg-cyan-800 disabled:opacity-40 sm:h-10 sm:w-10";

export function QuantityControl({ line, productId, options = false }: { line?: CartLine; productId: string; options?: boolean }) {
  const { preview, notify } = useShopping();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  function adjust(change: number) {
    if (options && change > 0) return preview(productId);
    setError("");
    start(async () => {
      try {
        const quantity = (line?.quantity ?? 0) + change;
        if (line && quantity === 0) {
          await removeCartItem(line.id);
          notify("تم حذف المنتج من السلة");
          return;
        }
        const form = new FormData();
        form.set("quantity", String(quantity));
        const result = line ? await updateCartItemQuantity(line.id, {}, form)
          : await addToCart(productId, null, null, null, {}, form);
        if (result.error) setError(result.error);
        else if (result.success) notify(line ? "تم تحديث الكمية" : "تمت الإضافة إلى سلة التسوق");
      } catch { setError("تعذّر تعديل السلة. حاول مجددًا."); }
    });
  }
  return (
    <div>
      <div className="inline-flex items-center rounded-xl bg-chrome font-sans text-sm font-bold text-white" aria-busy={pending}>
        <button type="button" aria-label={options ? "اختيار المواصفات" : line ? "زيادة الكمية" : "إضافة للسلة"}
          className={control + " text-2xl font-normal"} disabled={pending} onClick={() => adjust(1)}>+</button>
        {line && <>
          <span className="min-w-5 text-center">{line.quantity}</span>
          <button type="button" className={control + " text-xl"} disabled={pending}
            aria-label={line.quantity === 1 ? "حذف من السلة" : "تقليل الكمية"} onClick={() => adjust(-1)}>
            {line.quantity > 1 ? "−" : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-rose-400" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></svg>}
          </button>
        </>}
      </div>
      {error && <p role="alert" className="max-w-40 text-xs text-rose-700">{error}</p>}
    </div>
  );
}

interface Props {
  catalogPath: CatalogPath;
  id: string;
  sku: string;
  title: string;
  images: { url: string; altText: string | null }[];
  options: boolean;
  unavailable: boolean;
  eligibility: CartEligibility;
  catalog: boolean;
  children: ReactNode;
}

export function CardActions({ catalogPath, id, sku, title, images, options, unavailable, eligibility, catalog, children }: Props) {
  const { preview, lines } = useShopping();
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];
  const items = lines.filter((line) => line.productId === id);
  return (
    <>
      <div className={catalog ? "relative aspect-square max-h-[290px] w-full overflow-hidden bg-white" : "relative aspect-square w-full overflow-hidden bg-white"}>
        <CatalogLink href={catalogPath + "/" + encodeURIComponent(sku)} aria-label={"صور " + title}
          className="block h-full w-full">
          {current ? <ProductThumbnail key={current.url} url={current.url} alt={current.altText || title}
            className={"h-full w-full transition-transform duration-300 hover:scale-105 " + (catalog ? "object-contain p-2" : "object-cover")} />
            : <ProductImagePlaceholder className="h-full w-full" />}
        </CatalogLink>
        {children}
      </div>
      <div className="mx-2 flex min-h-12 flex-wrap items-center justify-between gap-1 border-b border-navy-soft py-1 sm:mx-4 sm:py-2">
        {eligibility === "eligible" && items.length > 1 ? (
          <button type="button" aria-label="تعديل خيارات السلة" onClick={() => preview(id)} className="rounded-xl bg-chrome px-3 py-2 text-white">
            + {items.reduce((sum, item) => sum + item.quantity, 0)}
          </button>
        ) : eligibility === "eligible" && (!unavailable || items.length) ? (
          <QuantityControl productId={id} line={items[0]} options={options} />
        ) : (
          <button type="button" className={control + " text-2xl"} aria-label="عرض خيارات المنتج" onClick={() => preview(id)}>+</button>
        )}
        {images.length > 1 && !items.length && (
          <div className="flex items-center justify-center" aria-label="صور المنتج">
            {images.map((img, i) => <button key={i} type="button" aria-label={"الصورة " + (i + 1)} aria-pressed={index === i}
              onClick={() => setIndex(i)} className="grid h-8 min-w-4 place-items-center px-0.5">
              <span className={index === i ? "h-1.5 w-4 rounded-full bg-chrome" : "h-1.5 w-1.5 rounded-full bg-slate-400"} />
            </button>)}
          </div>
        )}
        <button type="button" aria-label={"عرض سريع " + title} title="عرض سريع" onClick={() => preview(id)} className={control}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M1.5 12s3.5-7 10.5-7 10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12Z" /><circle cx="12" cy="12" r="3.2" />
          </svg>
        </button>
      </div>
    </>
  );
}
