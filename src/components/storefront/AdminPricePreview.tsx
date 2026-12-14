import { cookies } from "next/headers";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { ADMIN_PREVIEW_COOKIE } from "@/lib/storefront-pricing";
import { SubmitButton } from "@/components/ui/SubmitButton";

import type { PriceMode } from "@/lib/catalog-queries";

const modes = { retail: "المفرق", wholesale: "الجملة", superWholesale: "جملة الجملة" } as const;

async function changePreview(mode: PriceMode) {
  "use server";
  await requireRole([ROLES.ADMIN]);
  const jar = await cookies();
  if (mode === "wholesale" || mode === "superWholesale") {
    jar.set(ADMIN_PREVIEW_COOKIE, mode === "superWholesale" ? "2" : "1", {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
    });
  } else {
    jar.delete(ADMIN_PREVIEW_COOKIE);
  }
}

export function AdminPricePreview({ mode }: { mode: PriceMode }) {
  return (
    <div className="flex items-center justify-center gap-1 pb-2 lg:pb-0">
      <span className="me-1 text-xs font-semibold text-white lg:hidden">معاينة الأسعار</span>
      {(Object.keys(modes) as PriceMode[]).map((tier) => (
        <form key={tier} action={changePreview.bind(null, tier)}>
          <SubmitButton size="sm" aria-pressed={mode === tier} disabled={mode === tier}
            variant={mode === tier ? "primary" : "outline"} pendingText="…"
            className="whitespace-nowrap px-2 text-xs text-white disabled:text-chrome disabled:opacity-100">
            {modes[tier]}
          </SubmitButton>
        </form>
      ))}
    </div>
  );
}
