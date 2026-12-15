import Link from "next/link";
import { isStorefrontProductAvailable } from "@/lib/storefront-products";
import { requireCartEligibleUser } from "@/lib/auth/guards";
import { getCurrentUserCart, getCartTotalCents, getAvailableStock } from "@/lib/cart";
import { isWholesalePriced, readCatalogPriceCents } from "@/lib/catalog-queries";
import { formatCurrencyFromCents } from "@/lib/utils";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImagePlaceholder } from "@/components/catalog/ProductImagePlaceholder";
import { CartQuantityForm } from "./CartQuantityForm";
import { removeCartItem, clearCart } from "./actions";

// Queries live DB/session data behind an auth guard, and has no shared
// layout to hang this on — force dynamic explicitly (see
// admin/layout.tsx for the full rationale).
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const user = await requireCartEligibleUser();
  const cart = await getCurrentUserCart(user);
  const items = cart?.items ?? [];

  if (items.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="customer-area mx-auto max-w-lg px-4 py-24">
          <EmptyState
            as="h1"
            icon={<ProductImagePlaceholder className="h-32 w-32 rounded-card" />}
            title="سلتك فارغة"
            message="لم تقم بإضافة أي منتجات إلى السلة بعد."
            action={
              <LinkButton href="/">تصفح المنتجات</LinkButton>
            }
          />
        </main>
        <Footer />
      </div>
    );
  }

  const totalCents = getCartTotalCents({ items });

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="customer-area mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-chrome">سلة المشتريات</h1>
        <form action={clearCart}>
          <Button type="submit" variant="outline" size="sm">
            إفراغ السلة
          </Button>
        </form>
      </div>

      <div className="flex flex-col divide-y divide-navy-soft rounded-2xl shadow-sm border border-navy-soft bg-navy-surface">
        {items.map((item) => {
          const unitPriceCents = readCatalogPriceCents(item.product);
          const isWholesale = isWholesalePriced(item.product);
          const availableStock = getAvailableStock(item.product, item.variantId, item.deviceColorVariantId);
          const thumbnail = item.product.images[0];

          return (
            <div key={item.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-card bg-navy-soft">
                {thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-entered external URLs
                  <img
                    src={thumbnail.url}
                    alt={thumbnail.altText ?? item.product.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <ProductImagePlaceholder className="h-full w-full" />
                )}
              </div>

              <div className="min-w-[10rem] flex-1">
                <Link
                  href={`/products/${encodeURIComponent(item.product.sku)}`}
                  className="font-medium text-neutral-bg hover:text-cyan-800"
                >
                  {item.product.nameAr ?? item.product.name}
                </Link>
                <p className="text-xs text-neutral-bg/50">
                  {item.product.sku}
                  {item.color && <span> — {item.color.nameAr ?? item.color.name}</span>}
                  {item.variant && <span> — {item.variant.phoneModel.phoneBrand.nameAr ?? item.variant.phoneModel.phoneBrand.name} / {item.variant.phoneModel.nameAr ?? item.variant.phoneModel.name}</span>}
                  {item.deviceColorVariant && (
                    <span>
                      {" "}
                      — {item.deviceColorVariant.phoneModel.phoneBrand.nameAr ?? item.deviceColorVariant.phoneModel.phoneBrand.name} / {item.deviceColorVariant.phoneModel.nameAr ?? item.deviceColorVariant.phoneModel.name} / {item.deviceColorVariant.color.nameAr ?? item.deviceColorVariant.color.name}
                    </span>
                  )}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-sm text-cyan-800">{formatCurrencyFromCents(unitPriceCents)}</span>
                  <Badge variant={isWholesale ? "gold" : "neutral"}>{"superWholesalePriceCents" in item.product ? "سعر جملة الجملة" : isWholesale ? "سعر الجملة" : "سعر المفرق"}</Badge>
                </div>
              </div>

              {isStorefrontProductAvailable(item.product) ? (
                <CartQuantityForm cartItemId={item.id} quantity={item.quantity} maxQuantity={availableStock} />
              ) : <Badge variant="warning">المنتج لم يعد متوفراً — يرجى حذفه من السلة</Badge>}

              <p className="w-24 text-end font-semibold text-neutral-bg">
                {formatCurrencyFromCents(unitPriceCents * item.quantity)}
              </p>

              <form action={removeCartItem.bind(null, item.id)}>
                <Button type="submit" variant="outline" size="sm">
                  حذف
                </Button>
              </form>
            </div>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>الإجمالي · {items.reduce((total, item) => total + item.quantity, 0)} قطعة</CardTitle>
          <span className="text-xl font-semibold text-cyan-800">{formatCurrencyFromCents(totalCents)}</span>
        </CardHeader>
        <CardContent>
          <Link href="/checkout" className="block rounded-xl bg-chrome py-3 text-center font-bold text-white hover:bg-cyan-800">إتمام الطلب ←
          </Link>
        </CardContent>
      </Card>
      </main>
      <Footer />
    </div>
  );
}
