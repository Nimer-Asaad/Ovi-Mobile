import "server-only";
import { cookies } from "next/headers";
import { ROLES } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth/session";
import { getPriceModeForUser, type PriceMode } from "@/lib/catalog-queries";

export const ADMIN_PREVIEW_COOKIE = "ovi_admin_wholesale_preview";

// Preview is restricted to browsing. Cart and checkout always use account pricing.
export async function getStorefrontPriceMode(user: SessionUser | null): Promise<PriceMode> {
  if (user?.role !== ROLES.ADMIN) return getPriceModeForUser(user);
  const preview = (await cookies()).get(ADMIN_PREVIEW_COOKIE)?.value;
  return preview === "2" ? "superWholesale" : preview === "1" ? "wholesale" : "retail";
}
