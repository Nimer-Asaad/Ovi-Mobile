"use client";

import { useState, useTransition } from "react";
import { addToCart } from "@/app/cart/actions";
import { useShopping } from "./ShoppingProvider";

interface Props {
  productId: string;
  colorId: string | null;
  variantId: string | null;
  deviceColorVariantId: string | null;
  maxQuantity: number;
}

export function AddToCartButton({ productId, colorId, variantId, deviceColorVariantId, maxQuantity }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const { notify, checkout } = useShopping();

  function submit(buy: boolean) {
    if (pending) return;
    setError("");
    start(async () => {
      try {
        const form = new FormData();
        form.set("quantity", String(quantity));
        const result = await addToCart(productId, colorId, variantId, deviceColorVariantId, {}, form);
        if (!result.success) return setError(result.error || "تعذّر إضافة المنتج");
        if (buy) checkout();
        else {
          setQuantity(1);
          notify("تمت الإضافة إلى سلة التسوق");
        }
      } catch { setError("تعذّرت الإضافة. حاول مجددًا."); }
    });
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">الكمية</span>
        <div className="inline-flex items-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 font-sans">
          <button type="button" aria-label="زيادة الكمية" disabled={pending || quantity >= maxQuantity} onClick={() => setQuantity(quantity + 1)} className="h-10 w-11 text-xl font-bold disabled:opacity-30">+</button>
          <input type="number" aria-label="الكمية" className="h-10 w-16 bg-white text-center font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            disabled={pending} min={1} max={maxQuantity} value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Math.min(maxQuantity, Math.floor(Number(e.target.value) || 1))))} />
          <button type="button" aria-label="تقليل الكمية" disabled={pending || quantity <= 1} onClick={() => setQuantity(quantity - 1)} className="h-10 w-11 text-xl font-bold disabled:opacity-30">−</button>
        </div>
      </div>
      <button type="button" onClick={() => submit(false)} disabled={pending} className="h-12 w-full rounded-xl bg-gold-champagne text-base font-extrabold text-chrome transition hover:bg-gold-light disabled:opacity-60">
        {pending ? "جارٍ الإضافة…" : "أضف إلى السلة"}
      </button>
      <button type="button" onClick={() => submit(true)} disabled={pending} className="h-12 w-full rounded-xl bg-chrome text-base font-bold text-white hover:bg-chrome-surface disabled:opacity-60">
        اشترِ الآن
      </button>
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
    </div>
  );
}
