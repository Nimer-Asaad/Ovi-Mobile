"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

export function ProductShelves({ latest, featured }: { latest: ReactNode; featured: ReactNode }) {
  const [chosen, setChosen] = useState(false);
  const showFeatured = !!featured && (chosen || !latest);
  if (!featured && !latest) return null;
  return (
    <section aria-label="منتجات المتجر" className="mx-auto max-w-[1520px] px-3 pt-5 sm:px-6 sm:pt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-6">
        <div className="flex items-center gap-1 rounded-2xl border border-navy-soft bg-white p-1 shadow-sm">
          {[false, true].map((tab) => (tab ? featured : latest) && (
            <button key={String(tab)} aria-pressed={showFeatured === tab} onClick={() => setChosen(tab)}
              className="rounded-xl px-3 py-2 text-xs font-bold text-neutral-bg/65 transition hover:text-neutral-bg aria-pressed:bg-chrome aria-pressed:text-white sm:px-6 sm:text-base">
              {tab ? "المنتجات المميّزة" : "وصل حديثًا"}
            </button>
          ))}
        </div>
        <Link href="/products" className="flex items-center gap-1 text-xs font-bold text-neutral-bg hover:text-gold-dark sm:gap-3 sm:text-base">
          عرض الكل <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12H3m7-7-7 7 7 7" /></svg>
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
        {showFeatured ? featured : latest}
      </div>
    </section>
  );
}
