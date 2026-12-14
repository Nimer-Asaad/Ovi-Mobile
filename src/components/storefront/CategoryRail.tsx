"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StorefrontCategory } from "@/lib/catalog-queries";

export function CategoryRail({ categories, activeCategory }: { categories: StorefrontCategory[]; activeCategory?: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; offset: number } | null>(null);
  const moved = useRef(false);
  const [edges, setEdges] = useState({ right: false, left: false });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    function update() {
      if (!el) return;
      const right = el.scrollLeft < -1;
      const left = el.scrollWidth - el.clientWidth + el.scrollLeft > 1;
      setEdges((old) => old.left === left && old.right === right ? old : { right, left });
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", update);
    update();
    return () => { observer.disconnect(); el.removeEventListener("scroll", update); };
  }, [categories]);

  useEffect(() => {
    const el = rail.current;
    const selected = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !selected) return;
    const bounds = el.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < bounds.left || item.right > bounds.right) {
      el.scrollLeft += item.left + item.width / 2 - bounds.left - bounds.width / 2;
    }
  }, [activeCategory, categories]);

  function arrow(side: "right" | "left") {
    return (
      <button type="button" aria-label={side === "right" ? "الأقسام إلى اليمين" : "الأقسام إلى اليسار"}
        disabled={!edges[side]} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-navy-soft bg-white text-neutral-bg hover:border-gold-champagne hover:text-gold-dark disabled:opacity-30"
        onClick={() => {
          const el = rail.current;
          if (el) el.scrollBy({ left: (side === "right" ? 1 : -1) * el.clientWidth * 0.8, behavior: "smooth" });
        }}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={side === "right" ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"} />
        </svg>
      </button>
    );
  }

  return (
    <nav dir="rtl" aria-label="الأقسام" className="flex items-center gap-1 px-2 py-2 sm:gap-3 sm:px-5">
      <Link href="/products" className="flex shrink-0 items-center gap-2 border-e border-navy-soft pe-2 text-xs font-bold text-neutral-bg hover:text-gold-dark sm:pe-4 sm:text-sm">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 5h20M2 12h20M2 19h20" /></svg>
        <span className="hidden sm:inline">كل المنتجات</span><span className="sm:hidden">الكل</span>
      </Link>
      {arrow("right")}
      <div ref={rail} className="min-w-0 flex-1 cursor-grab select-none overflow-x-auto overscroll-x-contain active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={(event) => {
          moved.current = false;
          if (event.pointerType === "mouse" && event.button === 0) {
            drag.current = { start: event.clientX, offset: event.currentTarget.scrollLeft };
          }
        }}
        onPointerMove={(event) => {
          if (!drag.current || !(event.buttons & 1)) return;
          const delta = event.clientX - drag.current.start;
          if (!moved.current && Math.abs(delta) < 5) return;
          moved.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.scrollLeft = drag.current.offset - delta;
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onClickCapture={(event) => {
          if (moved.current && event.detail > 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}>
        <div className="flex w-max items-center gap-1 whitespace-nowrap md:gap-2">
          {categories.map((category) => (
            <Link key={category.slug} draggable={false} aria-current={category.slug === activeCategory ? "page" : undefined} href={`/products?category=${encodeURIComponent(category.slug)}`}
              className="shrink-0 cursor-grab rounded-lg px-3 py-1.5 text-sm font-semibold text-neutral-bg/85 transition-colors hover:bg-gold-champagne/10 hover:text-gold-dark active:cursor-grabbing aria-[current=page]:bg-cyan-50 aria-[current=page]:font-bold aria-[current=page]:text-cyan-800">
              {category.nameAr ?? category.name}
            </Link>
          ))}
        </div>
      </div>
      {arrow("left")}
    </nav>
  );
}
