import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ADMIN_NAV_ITEMS, ADMIN_ASSISTANT_NAV_ITEMS, ROLES } from "@/lib/constants";

export interface AdminTopbarProps {
  title: string;
  /** Picks the mobile pill-nav list and the role badge text — same
   * presentational-only caveat as AdminSidebar's role prop. */
  role: string;
}

/** Admin dashboard topbar. Below `md` — where `AdminSidebar` is hidden —
 * this also renders a horizontally scrollable pill nav so admin sections
 * stay reachable on small screens. Dark navy "chrome" — see
 * tailwind.config.ts chrome.* tokens — kept separate from the light navy.*
 * tokens used by the admin content area. Notifications land in a later
 * phase. */
export function AdminTopbar({ title, role }: AdminTopbarProps) {
  const isAssistant = role === ROLES.ADMIN_ASSISTANT;
  const navItems = isAssistant ? ADMIN_ASSISTANT_NAV_ITEMS : ADMIN_NAV_ITEMS;

  return (
    <header className="sticky top-0 z-30 border-b border-chrome-border bg-chrome shadow-sm print:hidden">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
        <h1 className="text-sm font-semibold text-white sm:text-lg">{title}</h1>

        <div className="flex items-center gap-2 sm:gap-3">
          {role === ROLES.ADMIN && (
            <Link href="/" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-card bg-gold-champagne px-3 text-sm font-bold text-chrome hover:bg-gold-light">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="h-4 w-4">
                <path d="M3 10v11h18V10M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM9 21v-7h6v7" />
              </svg>
              تصفّح المتجر
            </Link>
          )}
          <Badge variant="gold" className="hidden border-gold-champagne/40 bg-gold-champagne/15 text-gold-light sm:inline-flex">
            {isAssistant ? "مساعد الأدمن" : "مدير النظام"}
          </Badge>
          <LogoutButton className="border-gold-champagne/40 text-gold-light hover:bg-chrome-surface" />
        </div>
      </div>

      <nav
        aria-label="التنقل في لوحة التحكم"
        className="flex gap-2 overflow-x-auto border-t border-chrome-border px-3 py-2 md:hidden"
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 whitespace-nowrap rounded-full border border-chrome-border px-3 py-1.5 text-xs font-medium text-white/70 transition-colors hover:border-gold-champagne/50 hover:bg-chrome-surface hover:text-gold-light"
          >
            {item.labelAr}
          </Link>
        ))}
      </nav>
    </header>
  );
}
