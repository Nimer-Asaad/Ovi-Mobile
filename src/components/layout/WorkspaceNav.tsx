"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; labelAr: string };
const sections = [
  { title: "الرئيسية", keys: ["", "ai"], path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  { title: "المبيعات", keys: ["orders","reports","sales","online"], path: "M3 3v18h18M8 16v-5m5 5V5m5 11V9" },
  { title: "الكتالوج", keys: ["products","categories","brands","colors","phone-devices","suppliers"], path: "M12 2 2 7v10l10 5 10-5V7z M2 7l10 5 10-5m-10 5v10M7 5l10 5" },
  { title: "المخزون", keys: ["inventory","stock","movements","requests"], path: "M2 21V8l10-6 10 6v13H2zm5 0V10h10v11M7 14h10M7 18h10" },
  { title: "الأشخاص والحسابات", keys: ["users","merchants","super-wholesale","reps","rep-requests","accounts"], path: "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M16 4a4 4 0 0 1 0 7m1 3q5 1 5 7" },
  { title: "المتجر", keys: [], path: "M4 7h16l1 14H3zm4 2V6a4 4 0 0 1 8 0v3" },
];
export function WorkspaceNav({ items, mobile = false }: { items: readonly Item[]; mobile?: boolean }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query,setQuery] = useState("");
  const active = items.filter(i => i.href === pathname || (i.href.split("/").length > 2 && pathname.startsWith(i.href + "/"))).sort((a,b) => b.href.length-a.href.length)[0];
  const matches = items.filter(i => i.labelAr.toLowerCase().includes(query.trim().toLowerCase()));
  const menu = <div className="flex h-full flex-col bg-chrome text-white">
    <div className="flex h-16 shrink-0 items-center justify-between px-5">
      <span dir="ltr" className="font-sans text-lg font-bold"><i className="text-2xl font-black tracking-tight text-cyan-300">Ovi</i> Mobile</span>
      {mobile && <button aria-label="إغلاق القائمة" className="h-9 w-9 rounded-full bg-white/10 text-xl" onClick={() => dialog.current?.close()}>×</button>}
    </div>
    <div className="px-3 pb-2">
      <input type="text" placeholder="بحث في القائمة…" aria-label="بحث في القائمة" className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-slate-300 focus:border-cyan-300" value={query} onChange={e=>setQuery(e.target.value)} />
    </div>
    <nav aria-label="أقسام اللوحة" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 [scrollbar-color:#37536a_transparent] [scrollbar-width:thin]">
      {!matches.length && <p className="p-3 text-sm">لا توجد نتائج</p>}
      {sections.map(section => {
        const links = matches.filter(i => (sections.find(s => s.keys.includes(i.href === "/rep/products" ? "store" : i.href.split("/")[2] ?? "")) ?? sections[sections.length - 1]) === section);
        if (!links.length) return null;
        return <div key={section.title}>
          <div className="mb-1 mt-4 flex items-center gap-2 px-2 text-xs font-bold text-cyan-300">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={section.path}/></svg>{section.title}
          </div>
          {links.map(i => {
            const ItemLink = i.href === "/rep/products" ? "a" : Link;
            return <ItemLink key={i.href} href={i.href} aria-current={i === active ? "page" : undefined}
            onClick={() => {dialog.current?.close();setQuery("");}}
            className="my-0.5 flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10 aria-[current=page]:bg-cyan-300 aria-[current=page]:text-chrome">
            {i.labelAr}{i === active && <span aria-hidden>‹</span>}
          </ItemLink>;
          })}
        </div>;
      })}
    </nav>
  </div>;
  if (!mobile) return <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 self-start lg:block xl:w-60 print:hidden">{menu}</aside>;
  return <>
    <button aria-label="فتح القائمة" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-xl lg:hidden" onClick={() => dialog.current?.showModal()}>☰</button>
    <dialog ref={dialog} aria-label="القائمة" onClick={e=>{if(e.target===e.currentTarget) dialog.current?.close();}}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-none w-72 overflow-hidden bg-chrome p-0 backdrop:bg-chrome/60">{menu}</dialog>
  </>;
}
