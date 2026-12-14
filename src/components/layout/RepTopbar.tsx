import { WorkspaceNav } from "./WorkspaceNav";
import { REP_NAV_ITEMS } from "@/lib/constants";
import { LogoutButton } from "@/components/auth/LogoutButton";


export function RepTopbar({ title }: { title: string }) {
  return <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:gap-4 sm:px-6 print:hidden">
    <WorkspaceNav mobile items={REP_NAV_ITEMS} />
    <p className="me-auto hidden text-base font-extrabold text-chrome sm:block">{title}</p>
    <span className="me-auto text-sm font-bold sm:hidden">Ovi</span>
    <LogoutButton className="border-slate-200 text-slate-700 hover:bg-slate-100" />
  </header>;
}
