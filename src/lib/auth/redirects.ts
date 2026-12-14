import "server-only";
import { MERCHANT_STATUSES, ROLES } from "@/lib/constants";
import type { Role } from "@/types";
import type { SessionUser } from "@/lib/auth/session";

type Account = { role: Role; merchantStatus: string | null };

export function getPostLoginRedirect(user: Account): string {
  if (user.role === ROLES.RETAIL_CUSTOMER ||
      (user.role === ROLES.WHOLESALE_MERCHANT && user.merchantStatus === MERCHANT_STATUSES.APPROVED)) return "/";
  return getAccountHref(user);
}

export function getAccountHref(user: Account): string {
  switch (user.role) {
    case ROLES.ADMIN:
      return "/admin";
    // Least-privilege warehouse staff — /admin (the business-analytics
    // overview) is ADMIN-only, so this role lands directly on the one
    // section it's actually allowed into instead of bouncing through it.
    case ROLES.ADMIN_ASSISTANT:
      return "/admin/orders";
    case ROLES.SALES_REPRESENTATIVE:
      return "/rep";
    case ROLES.WHOLESALE_MERCHANT:
      return user.merchantStatus === MERCHANT_STATUSES.APPROVED ? "/merchant" : "/merchant/pending";
    case ROLES.RETAIL_CUSTOMER:
    default:
      return "/dashboard";
  }
}

/** Single source of truth for the homepage "تصفح المنتجات" CTA destination
 * — deliberately distinct from getPostLoginRedirect since a customer or
 * approved merchant clicking "browse products" should land on /products
 * (the actual shopping experience), not their generic account landing
 * page. Admins can browse the catalog in preview mode. */
export function getShopCtaHref(user: SessionUser | null): string {
  if (!user) return "/login";

  switch (user.role) {
    case ROLES.RETAIL_CUSTOMER:
    case ROLES.ADMIN:
      return "/products";
    case ROLES.WHOLESALE_MERCHANT:
      return user.merchantStatus === MERCHANT_STATUSES.APPROVED ? "/products" : "/merchant/pending";
    case ROLES.ADMIN_ASSISTANT:
      return "/admin/orders";
    case ROLES.SALES_REPRESENTATIVE:
      return "/rep";
    default:
      return "/products";
  }
}
