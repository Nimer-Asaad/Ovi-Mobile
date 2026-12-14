import Link from "next/link";
import { VisibilityRefresh } from "@/components/storefront/VisibilityRefresh";
import { AdminPricePreview } from "@/components/storefront/AdminPricePreview";
import { getStorefrontPriceMode } from "@/lib/storefront-pricing";
import { getSession } from "@/lib/auth/session";
import { getCartEligibility, getCartItemCount } from "@/lib/cart";
import { getPostLoginRedirect } from "@/lib/auth/redirects";
import { getActiveCategories } from "@/lib/catalog-queries";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { CategoryStrip } from "@/components/storefront/CategoryStrip";
import { ROLES } from "@/lib/constants";

function SearchForm({ className }: { className?: string }) {
  return (
    <form action="/products" method="GET" className={className} role="search">
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          name="q"
          placeholder="ابحث عن منتج أو رمز SKU…"
          className="h-11 w-full rounded-xl border border-white bg-white ps-10 pe-3 text-sm text-neutral-bg placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-champagne"
        />
      </div>
    </form>
  );
}

/** Public site header. Fetches the session itself (cheap: one cookie read +
 * an indexed lookup) so it can show cart access only to eligible viewers.
 * Two levels: a dark navy "chrome" bar (see tailwind.config.ts chrome.*
 * tokens, kept separate from the light navy.* tokens used by page content)
 * and a light category-navigation row built only from real `Category` rows. */
export async function Header({ activeCategory }: { activeCategory?: string } = {}) {
  const [user, categories] = await Promise.all([getSession(), getActiveCategories()]);
  const cartEligibility = getCartEligibility(user);
  const cartCount =
    cartEligibility === "eligible" && user ? await getCartItemCount(user.id) : 0;
  const isCustomer = user?.role === ROLES.RETAIL_CUSTOMER;
  const accountHref = user ? getPostLoginRedirect(user) : "/login";

  return (
    <header className="sticky top-0 z-40 border-b border-navy-soft bg-chrome shadow-sm">
      <VisibilityRefresh />
      <div className="mx-auto max-w-[1520px] px-4 sm:px-6">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 py-2 md:gap-6 md:py-3">
          <Link href="/" className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-90">
            <span dir="ltr" className="inline-flex items-baseline gap-1.5 font-sans text-lg font-bold tracking-tight text-white sm:text-xl">
              <span className="text-3xl font-black italic tracking-tighter text-gold-light sm:text-4xl">Ovi</span> Mobile
            </span>
          </Link>

          <SearchForm className="hidden min-w-0 flex-1 md:block" />

          {user?.role === ROLES.ADMIN && <div className="hidden lg:block"><AdminPricePreview mode={await getStorefrontPriceMode(user)} /></div>}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {cartEligibility === "eligible" && (
              <Link
                href="/cart"
                className="relative flex items-center gap-1.5 rounded-card px-2.5 py-1.5 text-sm text-white/75 transition-colors hover:bg-chrome-surface hover:text-gold-light"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                <span className="hidden sm:inline">السلة</span>
                {cartCount > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold-champagne px-1 text-[10px] font-semibold text-white">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            {isCustomer && (
              <Link
                href="/orders"
                className="hidden rounded-card px-2.5 py-1.5 text-sm text-white/75 transition-colors hover:bg-chrome-surface hover:text-gold-light sm:inline-block"
              >
                طلباتي
              </Link>
            )}

            {user ? (
              <Link
                href={accountHref}
                className="rounded-card border border-gold-champagne/40 px-3 py-1.5 text-xs font-medium text-gold-light transition-colors hover:bg-gold-champagne/15"
              >
                {user.role === ROLES.ADMIN ? "لوحة الإدارة" : "حسابي"}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-card border border-gold-champagne/40 px-3 py-1.5 text-xs font-medium text-gold-light transition-colors hover:bg-gold-champagne/15"
                >
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  className="hidden rounded-card px-3 py-1.5 text-xs font-medium text-white/60 transition-colors hover:text-gold-light sm:inline-block"
                >
                  إنشاء حساب
                </Link>
              </>
            )}

            {isCustomer && (
              <LogoutButton className="whitespace-nowrap border-gold-champagne/40 px-2 text-xs text-gold-light hover:bg-chrome-surface" />
            )}
          </div>
        </div>

        <SearchForm className="pb-2 md:hidden" />
        {user?.role === ROLES.ADMIN && (
          <div className="lg:hidden"><AdminPricePreview mode={await getStorefrontPriceMode(user)} /></div>
        )}
      </div>

      <div className="border-t border-navy-soft bg-navy-surface">
        <div className="mx-auto max-w-[1520px]">
          <CategoryStrip categories={categories} variant="pills" activeCategory={activeCategory} />
        </div>
      </div>
    </header>
  );
}
