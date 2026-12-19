import { LogoutButton } from "@/components/auth/LogoutButton";


export function RepTopbar({ title }: { title: string }) {
  return <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:gap-4 sm:px-6 print:hidden">

    <p className="me-auto hidden text-base font-extrabold text-chrome lg:block">{title}</p>
    <span dir="ltr" className="me-auto font-sans text-xl font-extrabold tracking-tight text-chrome lg:hidden"><i className="text-2xl font-black text-teal-600">Ovi</i> Mobile</span>
    <LogoutButton className="border-slate-200 text-slate-700 hover:bg-slate-100" />
  </header>;
}
