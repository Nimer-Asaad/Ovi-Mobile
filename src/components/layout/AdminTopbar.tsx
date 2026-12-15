import { ThemeSwitch } from "./AdminTheme";
import { WorkspaceNav } from "./WorkspaceNav";
import { ADMIN_NAV_ITEMS, ADMIN_ASSISTANT_NAV_ITEMS, ROLES } from "@/lib/constants";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ReviewBell } from "@/components/admin/users/ReviewBell";
import Link from "next/link";

export function AdminTopbar({ title, role }: { title: string; role: string }) {
  return <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-2 max-[400px]:justify-between max-[400px]:gap-1 max-[360px]:px-1 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:gap-4 sm:px-6 print:hidden">
    <WorkspaceNav mobile items={role === ROLES.ADMIN_ASSISTANT ? ADMIN_ASSISTANT_NAV_ITEMS : ADMIN_NAV_ITEMS} />
    <p className="me-auto hidden text-base font-extrabold text-chrome sm:block">{title}</p>
    <span className="me-auto text-sm font-bold max-[400px]:hidden sm:hidden">Ovi</span>
    <ThemeSwitch />
    {role === ROLES.ADMIN && <ReviewBell />}
    {role === ROLES.ADMIN && <Link href="/" className="rounded-xl bg-chrome px-3 py-2 text-sm font-bold text-white hover:bg-cyan-800"><span className="hidden sm:inline">تصفّح </span>المتجر ↗</Link>}
    <LogoutButton className="border-slate-200 text-slate-700 hover:bg-slate-100" />
  </header>;
}
