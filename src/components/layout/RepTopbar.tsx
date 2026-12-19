import { LogoutButton } from "@/components/auth/LogoutButton";


export function RepTopbar({ title }: { title: string }) {
  return <header className="sticky top-0 z-30 flex min-h-16 flex-wrap justify-between items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:gap-4 sm:px-6 print:hidden">

    <p className="me-auto hidden text-base font-extrabold text-chrome lg:block">{title}</p>
    <span dir="ltr" className="font-sans text-xl font-extrabold tracking-tight text-chrome lg:hidden"><i className="text-2xl font-black text-teal-600">Ovi</i> Mobile</span>
    <div className="relative">
      <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-chrome lg:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m6-14 5 5-5 5M9 12h12"/>
      </svg>
      <LogoutButton className="border-slate-300 text-chrome hover:bg-slate-100 max-lg:pr-9" />
    </div>
  </header>;
}
