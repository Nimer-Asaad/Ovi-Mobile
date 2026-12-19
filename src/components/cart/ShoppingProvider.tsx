"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { CatalogLink } from "@/components/catalog/CatalogLink";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getQuickProduct } from "@/app/products/quick-view";
import { ProductGallery } from "@/components/catalog/ProductGallery";
import { ProductPurchasePanel } from "@/components/catalog/ProductPurchasePanel";

export interface CartLine {
  id: string;
  productId: string;
  quantity: number;
  colorId: string | null;
  variantId: string | null;
  deviceColorVariantId: string | null;
}

const Shopping = createContext<{
  lines: CartLine[];
  preview: (id: string) => void;
  notify: (message: string) => void;
  checkout: () => void;
} | null>(null);

export function useShopping() {
  const value = useContext(Shopping);
  if (!value) throw new Error("Missing ShoppingProvider");
  return value;
}

function QuickView({ id, close }: { id: string; close: () => void }) {
  const catalogPath = usePathname().startsWith("/rep/") ? "/rep/products" : "/products";
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof getQuickProduct>>>();
  useEffect(() => {
    const el = dialog.current!;
    const overflow = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    let active = true;
    getQuickProduct(id, catalogPath === "/rep/products").then((product) => { if (active) setData(product); })
      .catch(() => { if (active) setData(null); });
    return () => { active = false; el.close(); document.body.style.overflow = overflow; };
  }, [id, catalogPath]);

  return (
    <dialog ref={dialog} aria-label="عرض سريع" dir="rtl" onCancel={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto max-h-[92dvh] w-[min(96vw,1060px)] max-w-none overflow-y-auto overscroll-contain rounded-3xl bg-white p-0 text-neutral-bg shadow-2xl backdrop:bg-chrome/60 backdrop:backdrop-blur-sm">
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-navy-soft bg-white px-5 py-3">
        <h2 className="font-extrabold">عرض سريع</h2>
        <button type="button" aria-label="إغلاق العرض السريع" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xl hover:bg-slate-200" onClick={close}>×</button>
      </div>
      {!data ? <p role="status" className="p-12 text-center">{data === null ? "تعذّر عرض المنتج حاليًا" : "جارٍ تحميل المنتج…"}</p> : (
        <div className="grid items-start gap-4 p-4 md:grid-cols-2 md:gap-7 md:p-7">
          <div className="min-w-0 md:sticky md:top-20"><ProductGallery images={data.images} name={data.panel.title} compact /></div>
          <div className="min-w-0">
            <ProductPurchasePanel {...data.panel} quick />
            <CatalogLink href={catalogPath + "/" + encodeURIComponent(data.panel.sku)} onClick={catalogPath === "/products" ? close : undefined}
              className="mt-4 inline-flex text-sm font-semibold text-cyan-800 underline underline-offset-4">عرض صفحة المنتج الكاملة</CatalogLink>
          </div>
        </div>
      )}
    </dialog>
  );
}

export function ShoppingProvider({ lines, children }: { lines: CartLine[]; children: React.ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const router = useRouter();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <Shopping.Provider value={{
      lines,
      preview: (key) => { setToast(null); setId(key); },
      notify: (message) => { setId(null); setToast({ message }); },
      checkout: () => { setId(null); router.push("/checkout"); },
    }}>
      {children}
      {id && <QuickView id={id} close={() => setId(null)} />}
      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[120] flex w-max max-w-[96vw] -translate-x-1/2 animate-fade-in items-center gap-3 rounded-full border border-navy-soft bg-white p-2 ps-4 text-xs font-bold shadow-2xl sm:text-sm">
          {toast.message}
          <Link href="/cart" className="shrink-0 rounded-full bg-chrome px-4 py-3 text-white">عرض السلة ‹</Link>
          <button type="button" onClick={() => setToast(null)} aria-label="إغلاق الإشعار" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-lg text-emerald-700">✓</button>
        </div>
      )}
    </Shopping.Provider>
  );
}
