"use client";

import { RepRetailPrice } from "./RepPrices";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useShopping } from "@/components/cart/ShoppingProvider";
import { QuantityControl } from "./CardActions";
import { Badge } from "@/components/ui/Badge";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { ColorSwatchSelector, type ColorSwatchOption } from "@/components/catalog/ColorSwatchSelector";
import { PhoneModelGrid } from "@/components/catalog/PhoneModelGrid";
import { formatCurrencyFromCents } from "@/lib/utils";
import type { CartEligibility } from "@/lib/cart";

export interface ProductPurchasePanelProps {
  productId: string;
  title: string;
  sku: string;
  categoryName: string | null;
  brandName: string | null;
  priceCents: number;
  repRetailCents?: number;
  isWholesale: boolean;
  isSuperWholesale: boolean;
  isFeatured: boolean;
  /** Whole-product stock, used only for a non-variant product — a
   * PHONE_COMPATIBILITY product's stock always comes from the selected
   * variant instead. Color never affects stock either way — see the
   * InventoryItem doc comment in prisma/schema.prisma. */
  totalStock: number;
  /** Empty for a product with no color options. Independent of variantMode:
   * a phone-variant product can also offer colors, purely descriptive.
   * Never shown for a DEVICE_MODEL_COLOR product — its color is already
   * part of the combination picker below. */
  colorOptions: ColorSwatchOption[];
  variantMode: string;
  variantAllocationStatus: string;
  variants: {
    id: string;
    variantCode: string | null;
    stock: number;
    brand: { id: string; name: string; nameAr: string | null };
    model: { id: string; name: string; nameAr: string | null };
  }[];
  /** TOTAL_STOCK | DEVICE_MODEL_COLOR. */
  inventoryTrackingMode: string;
  /** Active brand+model+color combinations, each with its own independent
   * stock — the picker's data source for a DEVICE_MODEL_COLOR product. */
  deviceColorVariants: {
    id: string;
    stock: number;
    brand: { id: string; name: string; nameAr: string | null };
    model: { id: string; name: string; nameAr: string | null };
    color: { id: string; name: string; nameAr: string | null; hexCode: string | null };
  }[];
  cartEligibility: CartEligibility;
  quick?: boolean;
  description?: string | null;
}

/** Purchase card — title/meta/price/stock/model/color/cart action. Every
 * prop the page already computes from the existing price-mode select and
 * readCatalogPriceCents/isWholesalePriced helpers. Phone model (drives
 * stock) and color (purely descriptive) are independent selections — a
 * product can offer either, both, or neither. */
export function ProductPurchasePanel({
  productId,
  title,
  sku,
  categoryName,
  brandName,
  priceCents,
  repRetailCents,
  isWholesale,
  isSuperWholesale,
  isFeatured,
  totalStock,
  colorOptions,
  variantMode,
  variantAllocationStatus,
  variants,
  inventoryTrackingMode,
  deviceColorVariants,
  cartEligibility,
  quick = false,
  description,
}: ProductPurchasePanelProps) {
  const usesDeviceColor = inventoryTrackingMode === "DEVICE_MODEL_COLOR";
  const [selectedColorId, setSelectedColorId] = useState<string | null>(() => colorOptions[0]?.id ?? null);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [selectedDcBrandId, setSelectedDcBrandId] = useState<string | null>(null);
  const [selectedDcModelId, setSelectedDcModelId] = useState<string | null>(null);
  const [selectedDcColorId, setSelectedDcColorId] = useState<string | null>(null);

  const hasColors = colorOptions.length > 0 && !usesDeviceColor;
  const usesVariants = variantMode === "PHONE_COMPATIBILITY";
  const variantReady = variantAllocationStatus === "READY";
  const brands = useMemo(() => Array.from(new Map(variants.map((variant) => [variant.brand.id, variant.brand])).values()), [variants]);
  const models = useMemo(() => Array.from(new Map(variants.filter((variant) => variant.brand.id === selectedBrandId).map((variant) => [variant.model.id, variant.model])).values()), [variants, selectedBrandId]);
  // A variant's identity is product + phone model only, so at most one
  // variant matches the selected model.
  const selectedVariant = useMemo(() => variants.find((variant) => variant.model.id === selectedModelId) ?? null, [variants, selectedModelId]);

  const dcBrands = useMemo(() => Array.from(new Map(deviceColorVariants.map((combo) => [combo.brand.id, combo.brand])).values()), [deviceColorVariants]);
  const dcModels = useMemo(() => Array.from(new Map(deviceColorVariants.filter((combo) => combo.brand.id === selectedDcBrandId).map((combo) => [combo.model.id, combo.model])).values()), [deviceColorVariants, selectedDcBrandId]);
  const dcColorsForModel = useMemo(() => deviceColorVariants.filter((combo) => combo.model.id === selectedDcModelId), [deviceColorVariants, selectedDcModelId]);
  // A combination's identity is product + model + color, so at most one
  // combination matches the selected model + color pair.
  const selectedCombo = useMemo(() => dcColorsForModel.find((combo) => combo.color.id === selectedDcColorId) ?? null, [dcColorsForModel, selectedDcColorId]);

  const effectiveStock = usesVariants ? (selectedVariant?.stock ?? 0) : usesDeviceColor ? (selectedCombo?.stock ?? 0) : totalStock;

  const { lines } = useShopping();
  const inCart = lines.filter((item) => item.productId === productId);
  const Title = quick ? "h2" : "h1";
  const brandId = usesDeviceColor ? selectedDcBrandId : selectedBrandId;
  const modelId = usesDeviceColor ? selectedDcModelId : selectedModelId;
  const prompt = !totalStock ? null
    : (usesVariants || usesDeviceColor) && !brandId ? "اختر ماركة هاتفك"
    : (usesVariants || usesDeviceColor) && !modelId ? "اختر موديل هاتفك"
    : usesDeviceColor && !selectedCombo ? "اختر اللون المتوفر للموديل" : null;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
        {isFeatured && <Badge className="border-cyan-200 bg-cyan-50 text-cyan-800">★ مميّز</Badge>}
        {categoryName && <span>{categoryName}</span>}
        {brandName && brandName !== "Generic" && <span>· {brandName}</span>}
        <bdi className="ms-auto font-sans tracking-wide">{sku}</bdi>
      </div>
      <Title className="text-xl font-extrabold leading-snug text-neutral-bg sm:text-2xl lg:text-3xl"><bdi>{title}</bdi></Title>
      {description && <p className="line-clamp-3 text-sm leading-7 text-slate-600">{description}</p>}
      <div className="flex flex-wrap items-center gap-3 border-y border-navy-soft py-3">
        <p className="text-3xl font-extrabold text-cyan-800">{formatCurrencyFromCents(priceCents)}</p>
        <Badge>{isSuperWholesale ? "سعر جملة الجملة" : isWholesale ? "سعر الجملة" : "سعر المفرق"}</Badge>
        {repRetailCents !== undefined && <RepRetailPrice cents={repRetailCents} />}
        <span className={totalStock > 0 ? "ms-auto text-sm font-bold text-emerald-700" : "ms-auto text-sm font-bold text-rose-700"}>
          {totalStock > 0 ? "● متوفر" : "غير متوفر حاليًا"}
        </span>
      </div>

      {usesVariants && totalStock > 0 && (
        <div className="space-y-4">
          {!variantReady && <p className="rounded-card border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">هذا المنتج قيد مراجعة وتوزيع المخزون على الموديلات.</p>}
          <div><p className="mb-2 text-sm font-bold text-neutral-bg">ماركة الهاتف</p><div className="flex flex-wrap gap-2">{brands.map((brand) => <button key={brand.id} aria-pressed={selectedBrandId === brand.id} type="button" onClick={() => { setSelectedBrandId(brand.id); setSelectedModelId(null); }} className={`rounded-xl border px-5 py-2 text-sm font-semibold ${selectedBrandId === brand.id ? "border-chrome bg-chrome font-bold text-white" : "border-navy-soft text-neutral-bg/70"}`}>{brand.nameAr ?? brand.name}</button>)}</div></div>
          {selectedBrandId && <PhoneModelGrid key={selectedBrandId} models={models} selectedModelId={selectedModelId} onSelect={setSelectedModelId} />}
        </div>
      )}

      {usesDeviceColor && totalStock > 0 && (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-bold text-neutral-bg">ماركة الهاتف</p>
            <div className="flex flex-wrap gap-2">
              {dcBrands.map((brand) => (
                <button
                  key={brand.id}
                  aria-pressed={selectedDcBrandId === brand.id}
                  type="button"
                  onClick={() => { setSelectedDcBrandId(brand.id); setSelectedDcModelId(null); setSelectedDcColorId(null); }}
                  className={`rounded-xl border px-5 py-2 text-sm font-semibold ${selectedDcBrandId === brand.id ? "border-chrome bg-chrome font-bold text-white" : "border-navy-soft text-neutral-bg/70"}`}
                >
                  {brand.nameAr ?? brand.name}
                </button>
              ))}
            </div>
          </div>
          {selectedDcBrandId && (
            <PhoneModelGrid
              key={selectedDcBrandId}
              models={dcModels}
              selectedModelId={selectedDcModelId}
              onSelect={(modelId) => { setSelectedDcModelId(modelId); setSelectedDcColorId(null); }}
            />
          )}
          {selectedDcModelId && (
            dcColorsForModel.length > 0 ? (
              <ColorSwatchSelector
                colors={dcColorsForModel.map((combo) => combo.color)}
                selectedColorId={selectedDcColorId}
                onSelect={setSelectedDcColorId}
              />
            ) : (
              <p className="text-sm text-neutral-bg/50">لا تتوفر ألوان لهذا الموديل حالياً.</p>
            )
          )}
        </div>
      )}

      {hasColors && (
        <ColorSwatchSelector colors={colorOptions} selectedColorId={selectedColorId} onSelect={setSelectedColorId} />
      )}

      {prompt && <p role="status" className="rounded-xl bg-cyan-50 px-4 py-3 text-sm font-semibold text-cyan-900">{prompt}</p>}
      {cartEligibility === "guest" && (
        <Link href="/login" className="rounded-xl bg-chrome px-4 py-3 text-center font-bold text-white">سجّل الدخول للشراء</Link>
      )}
      {cartEligibility === "eligible" && effectiveStock > 0 && !prompt && (!hasColors || selectedColorId) && (
        <AddToCartButton
          key={[productId, selectedColorId, selectedVariant?.id, selectedCombo?.id].join(":")}
          productId={productId}
          colorId={hasColors ? selectedColorId : null}
          variantId={selectedVariant?.id ?? null}
          deviceColorVariantId={selectedCombo?.id ?? null}
          maxQuantity={effectiveStock}
        />
      )}
      {inCart.length > 0 && <div className="space-y-2 border-t border-navy-soft pt-3">
        <Link href="/cart" className="text-sm font-bold text-cyan-800 underline">في سلّتك</Link>
        {inCart.map((line) => {
          const combo = deviceColorVariants.find((v) => v.id === line.deviceColorVariantId);
          const model = combo?.model ?? variants.find((v) => v.id === line.variantId)?.model;
          const color = combo?.color ?? colorOptions.find((c) => c.id === line.colorId);
          return <div key={line.id} className="flex flex-wrap items-center justify-between gap-2">
            <bdi className="text-sm">{[model?.nameAr || model?.name, color?.nameAr || color?.name].filter(Boolean).join(" · ") || title}</bdi>
            <QuantityControl line={line} productId={productId} />
          </div>;
        })}
      </div>}
    </div>
  );
}
