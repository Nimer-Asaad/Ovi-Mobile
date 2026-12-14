import { cookies } from "next/headers";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { ADMIN_PREVIEW_COOKIE } from "@/lib/storefront-pricing";
import { SubmitButton } from "@/components/ui/SubmitButton";

async function changePreview(wholesale: boolean) {
  "use server";
  await requireRole([ROLES.ADMIN]);
  const jar = await cookies();
  if (wholesale) {
    jar.set(ADMIN_PREVIEW_COOKIE, "1", {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
    });
  } else {
    jar.delete(ADMIN_PREVIEW_COOKIE);
  }
}

export function AdminPricePreview({ wholesale }: { wholesale: boolean }) {
  return (
    <form action={changePreview.bind(null, !wholesale)}
      className="flex flex-wrap items-center justify-between gap-2 border-t border-chrome-border py-2">
      <span className="text-xs font-semibold text-white sm:text-sm">
        {wholesale ? "معاينة أسعار الجملة" : "معاينة أسعار المفرق"}
      </span>
      <SubmitButton size="sm" pendingText="جارٍ التبديل…" className="whitespace-nowrap text-xs">
        {wholesale ? "عرض أسعار المفرق" : "عرض أسعار الجملة"}
      </SubmitButton>
    </form>
  );
}
