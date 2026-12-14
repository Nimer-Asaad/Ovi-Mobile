import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getAccountHref } from "@/lib/auth/redirects";
import { prisma } from "@/lib/prisma";
import { ROLES } from "@/lib/constants";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { LinkButton } from "@/components/ui/LinkButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { CustomerQuickActions } from "@/components/customer/CustomerQuickActions";
import { formatCurrencyFromCents } from "@/lib/utils";
import { getOrderStatusLabel, getOrderStatusBadgeVariant } from "@/lib/order-labels";

// Queries live DB/session data behind an auth guard, and has no shared
// layout to hang this on — force dynamic explicitly (see
// admin/layout.tsx for the full rationale).
export const dynamic = "force-dynamic";

/** Account details are opened explicitly from the storefront header. */
export default async function DashboardPage() {
  const user = await requireUser();

  if (user.role !== ROLES.RETAIL_CUSTOMER) {
    redirect(getAccountHref(user));
  }

  const [fullUser, recentOrders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, email: true, phone: true },
    }),
    prisma.order.findMany({
      where: { customerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { orderNumber: true, status: true, totalCents: true, createdAt: true },
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="customer-area mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-7">
        <div className="flex items-center justify-between gap-3">
          <h1>حسابي</h1>
          <Link href="/" className="text-sm font-bold text-cyan-800">العودة للمتجر ←</Link>
        </div>
        <CustomerQuickActions />
        <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[2fr_3fr]">
          <Card className="overflow-hidden p-0">
            <div className="overview flex items-center gap-4 p-6 text-white">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-cyan-200 text-2xl font-black text-chrome" aria-hidden>{user.name.trim().charAt(0)}</span>
              <div className="min-w-0">
                <h2 className="break-words text-xl font-bold"><bdi>{fullUser?.name ?? user.name}</bdi></h2>
                <p className="mt-1 text-sm text-cyan-200">حساب مفرق</p>
              </div>
            </div>
            <CardContent className="p-5">
              <dl className="grid gap-4 text-sm">
                <div>
                  <dt className="text-slate-600">البريد الإلكتروني</dt>
                  <dd dir="ltr" className="mt-1 break-all text-right font-semibold text-chrome">{fullUser?.email ?? user.email}</dd>
                </div>
                {fullUser?.phone && (
                  <div>
                    <dt className="text-slate-600">الهاتف</dt>
                    <dd dir="ltr" className="mt-1 break-all text-right font-semibold text-chrome">{fullUser.phone}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>آخر الطلبات</CardTitle>
              {recentOrders.length > 0 && (
                <Link href="/orders" className="text-sm font-medium text-cyan-800 hover:underline">
                  عرض الكل
                </Link>
              )}
            </CardHeader>
            <CardContent>
              {recentOrders.length === 0 ? (
                <EmptyState
                  title="لا توجد طلبات بعد"
                  message="ابدأ التسوق لترى طلباتك هنا."
                  action={
                    <LinkButton href="/products">تصفّح المنتجات</LinkButton>
                  }
                />
              ) : (
                <div className="flex flex-col divide-y divide-navy-soft">
                  {recentOrders.map((order) => (
                    <Link
                      key={order.orderNumber}
                      href={`/orders/${order.orderNumber}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:text-gold-dark"
                    >
                      <div>
                        <p className="text-sm text-neutral-bg">{order.orderNumber}</p>
                        <p className="text-xs text-slate-600">
                          {new Date(order.createdAt).toLocaleDateString("ar")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                          {getOrderStatusLabel(order.status)}
                        </Badge>
                        <span className="text-sm text-neutral-bg/70">
                          {formatCurrencyFromCents(order.totalCents)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      <Footer />
    </div>
  );
}
