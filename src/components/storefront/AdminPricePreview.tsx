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
    <div className="flex flex-wrap items-center gap-2 border-t border-chrome-border py-2">
      <span className="text-xs font-semibold text-white sm:me-auto sm:text-sm">معاينة الأسعار</span>
      {(Object.keys(modes) as PriceMode[]).map((tier) => (
        <form key={tier} action={changePreview.bind(null, tier)}>
          <SubmitButton size="sm" aria-pressed={mode === tier} disabled={mode === tier}
            variant={mode === tier ? "primary" : "outline"} pendingText="…"
            className="whitespace-nowrap px-2 text-xs text-white disabled:opacity-100">
            {modes[tier]}
          </SubmitButton>
        </form>
      ))}
    </div>
  );
}
