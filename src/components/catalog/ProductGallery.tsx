"use client";

import { useRef, useState } from "react";
import { ProductImagePlaceholder } from "@/components/catalog/ProductImagePlaceholder";
import { cn } from "@/lib/utils";

interface ProductGalleryProps {
  images: { url: string; altText: string | null; mediaType: string }[];
  name: string;
  compact?: boolean;
}

export function ProductGallery({ images, name, compact = false }: ProductGalleryProps) {
  const swipeX = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  // Tracks image URLs that failed to load so we can fall back to the design
  // system's placeholder instead of ever showing the browser's broken-image
  // icon — keyed by URL, not index, so it survives thumbnail re-ordering.
  const [failedUrls, setFailedUrls] = useState<Set<string>>(new Set());

  if (images.length === 0) {
    return <ProductImagePlaceholder className="aspect-square w-full rounded-card" />;
  }

  const active = images[activeIndex] ?? images[0];
  const activeFailed = !!active && failedUrls.has(active.url);

  function markFailed(url: string) {
    setFailedUrls((prev) => new Set(prev).add(url));
  }

  function move(step: number) {
    setActiveIndex((current) => (current + step + images.length) % images.length);
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className={cn("group relative flex w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-50",
        compact ? "h-[28dvh] md:h-[min(50dvh,450px)]" : "h-[min(78vw,390px)] lg:h-[min(57dvh,590px)]")}
        onTouchStart={(e) => { swipeX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const end = e.changedTouches[0]?.clientX;
          if (end !== undefined && swipeX.current !== null && Math.abs(end - swipeX.current) > 55) move(end > swipeX.current ? 1 : -1);
          swipeX.current = null;
        }}>
        {images.length > 1 && [-1, 1].map((dir) => (
          <button key={dir} type="button" aria-label={dir === 1 ? "الصورة التالية" : "الصورة السابقة"} onClick={() => move(dir)}
            className={cn("absolute top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-navy-soft bg-white/95 shadow-sm hover:text-cyan-800", dir === 1 ? "left-2" : "right-2")}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={dir === 1 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} /></svg>
          </button>
        ))}
        {activeFailed || !active ? (
          <ProductImagePlaceholder className="h-full w-full" />
        ) : active.mediaType === "VIDEO" ? (
          <video
            src={active.url}
            className="h-full w-full object-contain"
            controls
            onError={() => markFailed(active.url)}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-entered/uploaded URLs
          <img
            src={active.url}
            alt={active.altText ?? name}
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            onError={() => markFailed(active.url)}
          />
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, index) => {
            const thumbFailed = failedUrls.has(image.url);
            return (
              <button
                key={image.url}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-current={index === activeIndex}
                aria-label={"عرض الصورة " + (index + 1)}
                className={cn(
                  "relative h-14 w-14 shrink-0 sm:h-16 sm:w-16 overflow-hidden rounded-card border-2 transition-all hover:opacity-90",
                  index === activeIndex
                    ? "border-gold-champagne shadow-sm"
                    : "border-navy-soft hover:border-gold-champagne/50",
                )}
              >
                {thumbFailed ? (
                  <ProductImagePlaceholder className="h-full w-full" />
                ) : image.mediaType === "VIDEO" ? (
                  <div className="relative h-full w-full">
                    <video
                      src={image.url}
                      className="h-full w-full object-cover"
                      muted
                      onError={() => markFailed(image.url)}
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-navy-deep/30 text-[10px] font-semibold text-neutral-bg">
                      ▶
                    </span>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- see note above
                  <img
                    src={image.url}
                    alt={image.altText ?? name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    onError={() => markFailed(image.url)}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
