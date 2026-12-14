import { redirect } from "next/navigation";
import { isStorefrontProductAvailable } from "@/lib/storefront-products";
import { requireCartEligibleUser } from "@/lib/auth/guards";
import { getCurrentUserCart, getCartTotalCents } from "@/lib/cart";
import { getPriceModeForUser, readCatalogPriceCents } from "@/lib/catalog-queries";
import { formatCurrencyFromCents } from "@/lib/utils";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { CheckoutForm } from "./CheckoutForm";

// Queries live DB/session data behind an auth guard, and has no shared
// layout to hang this on — force dynamic explicitly (see
// admin/layout.tsx for the full rationale).
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await requireCartEligibleUser();
  const cart = await getCurrentUserCart(user);

  if (!cart || cart.items.length === 0 || cart.items.some((item) => !isStorefrontProductAvailable(item.product))) {
    redirect("/cart");
  }

  const priceMode = getPriceModeForUser(user);
  const isWholesale = priceMode !== "retail";
  const totalCents = getCartTotalCents(cart);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="customer-area mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-extrabold text-chrome">إتمام الطلب</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>بيانات التوصيل</CardTitle>
            </CardHeader>
            <CardContent>
              <CheckoutForm defaultName={user.name} />
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit border-t-4 border-t-cyan-600">
          <CardHeader>
            <CardTitle>ملخص الطلب</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              {cart.items.map((item) => {
                const unitPriceCents = readCatalogPriceCents(item.product);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-neutral-bg/80">
                      {item.product.nameAr ?? item.product.name}
                      {item.color && <span> — {item.color.nameAr ?? item.color.name}</span>}
                      {item.variant && (
                        <span> — {item.variant.phoneModel.phoneBrand.nameAr ?? item.variant.phoneModel.phoneBrand.name} / {item.variant.phoneModel.nameAr ?? item.variant.phoneModel.name}</span>
                      )}
                      <span className="text-neutral-bg/50"> × {item.quantity}</span>
                    </span>
                    <span className="text-neutral-bg">
                      {formatCurrencyFromCents(unitPriceCents * item.quantity)}
                    </span>
                  </div>
                );
              })}

              <Badge variant={isWholesale ? "gold" : "neutral"} className="self-start">
                {priceMode === "superWholesale" ? "أسعار جملة الجملة" : isWholesale ? "أسعار الجملة" : "أسعار المفرق"}
              </Badge>

              <div className="mt-2 flex items-center justify-between border-t border-navy-soft pt-3">
                <span className="font-semibold text-neutral-bg">الإجمالي</span>
                <span className="text-lg font-semibold text-cyan-800">
                  {formatCurrencyFromCents(totalCents)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      </main>
      <Footer />
    </div>
  );
}
