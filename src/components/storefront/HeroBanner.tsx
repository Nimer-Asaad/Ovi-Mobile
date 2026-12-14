"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ProductThumbnail } from "@/components/catalog/ProductThumbnail";
import { formatCurrencyFromCents } from "@/lib/utils";
import type { PriceMode } from "@/lib/catalog-queries";
import styles from "./HeroBanner.module.css";

export interface Slide {
  sku: string;
  title: string;
  images: string[];
  price: number;
}

const labels = { retail: "سعر المفرق", wholesale: "سعر الجملة", superWholesale: "سعر جملة الجملة" };

export function HeroBanner({ slides, mode }: { slides: Slide[]; mode: PriceMode }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = slides.length;
  const active = count ? index % count : 0;
  const slide = slides[active];

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || hover || reduced) return;
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % count), 5500);
    return () => window.clearTimeout(timer);
  }, [index, count, paused, hover, reduced]);

  if (!slide || !slide.images[0]) return null;
  const href = "/products/" + encodeURIComponent(slide.sku);
  function move(step: number) {
    setIndex((current) => (current + step + count) % count);
  }

  return (
    <section className="mx-auto max-w-[1520px] px-3 pt-4 sm:px-6 sm:pt-7" aria-roledescription="عرض شرائح" aria-label="منتجات مختارة">
      <div className={styles.banner} data-tone={active % 4}
        onPointerMove={(event) => { if (event.pointerType === "mouse") setHover(true); }}
        onPointerLeave={() => setHover(false)}
        onFocusCapture={(event) => { if (event.target.matches(":focus-visible")) setPaused(true); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") move(1);
          if (event.key === "ArrowRight") move(-1);
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          swiped.current = false;
          start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          if (!touch || !start.current) return;
          const dx = touch.clientX - start.current.x;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(touch.clientY - start.current.y)) {
            swiped.current = true;
            move(dx > 0 ? 1 : -1);
          }
          start.current = null;
        }}
        onClickCapture={(event) => {
          if (swiped.current && event.detail) { event.preventDefault(); event.stopPropagation(); swiped.current = false; }
        }}>
        <div className={styles.slide} key={slide.sku}>
          <Link href={href} className={styles.gallery} data-size={slide.images.length} aria-label={"عرض " + slide.title}>
            {slide.images.map((src, i) => (
              <span className={styles.photo} key={i}>
                <ProductThumbnail url={src} alt={i ? "" : slide.title} priority={i === 0} className="h-full w-full object-cover" />
              </span>
            ))}
          </Link>
          <div className={styles.copy}>
            <div className={styles.kicker}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 1c1 7 3 9 10 10-7 1-9 3-10 11-1-8-3-10-10-11C7 10 9 8 10 1ZM20 0l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" /></svg>
              اختيارات Ovi
              <span dir="ltr">{slide.sku}</span>
            </div>
            <h1 className={styles.title}><Link href={href}>{slide.title}</Link></h1>
            <div className={styles.price}>
              <strong>{formatCurrencyFromCents(slide.price)}</strong>
              <span>{labels[mode]}</span>
            </div>
            <Link className={styles.buy} href={href}>
              عرض المنتج
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12H3m7-7-7 7 7 7" /></svg>
            </Link>
          </div>
        </div>
        {count > 1 && <>
          {[-1, 1].map((step) => (
            <button key={step} className={styles.arrow} data-step={step} aria-label={step === 1 ? "المنتج التالي" : "المنتج السابق"} onClick={() => move(step)}>
              <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d={step === 1 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} />
              </svg>
            </button>
          ))}
          <div className={styles.pager}>
            {count <= 9 ? slides.map((item, i) => (
              <button key={item.sku} aria-label={"عرض " + item.title} aria-current={active === i} onClick={() => setIndex(i)} />
            )) : <span dir="ltr">{active + 1} / {count}</span>}
            {!reduced && <button className={styles.pause} aria-label={paused ? "تشغيل الشرائح" : "إيقاف الشرائح مؤقتًا"} onClick={() => setPaused(!paused)}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused ? "M4 2v12l10-6Z" : "M3 2h3v12H3zm7 0h3v12h-3z"} /></svg>
            </button>}
          </div>
        </>}
      </div>
    </section>
  );
}
