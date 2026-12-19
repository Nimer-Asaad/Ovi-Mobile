"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { formatCurrencyFromCents } from "@/lib/utils";

const options = { retail: "مفرق", wholesale: "جملة", both: "السعرين معًا" };

export function RepPriceSwitch({ preference }: { preference: { key: string; mode: keyof typeof options } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <div className="my-3 flex flex-wrap items-center gap-2">
    <div role="group" aria-label="عرض الأسعار" aria-busy={pending} className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
      {Object.entries(options).map(([mode, label]) => <button key={mode} type="button"
        disabled={pending} aria-pressed={mode === preference.mode}
        className="min-h-10 rounded-xl px-3 text-sm font-bold text-slate-600 aria-pressed:bg-cyan-700 aria-pressed:text-white disabled:opacity-70"
        onClick={() => {
          document.cookie = preference.key + "=" + mode + "; Path=/rep/products; SameSite=Lax";
          start(() => router.refresh());
        }}>{label}</button>)}
    </div>
    {preference.mode === "both" && <span className="text-xs text-slate-600">الترتيب والفلترة حسب الجملة</span>}
  </div>;
}

export function RepRetailPrice({ cents }: { cents: number }) {
  return <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-2 py-1 text-sm font-semibold text-slate-700">
    المفرق <bdi className="font-bold">{formatCurrencyFromCents(cents)}</bdi>
  </span>;
}
