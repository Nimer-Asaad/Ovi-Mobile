"use client";

import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { formatCurrencyFromCents } from "@/lib/utils";

const icons = {
  home: "M3 10 12 2l9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z",
  people: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0ZM5 21v-2a6 6 0 0 1 6-5h2a6 6 0 0 1 6 5v2ZM5 6a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M5 15q-4 0-4 5h2m16-5q4 0 4 5h-2",
  sale: "M1 4h3l3 12h12l1-5M5 7h7M7 20a1 1 0 1 0 2 0 1 1 0 1 0-2 0m10 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0M14 6a4 4 0 1 0 8 0 4 4 0 1 0-8 0m4-2v4m-2-2h4",
  payment: "M2 6h20v12H2ZM6 3h12M6 21h12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 12h.1M19 12h.1",
  box: "M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5",
  stock: "M1 6h13v12H8m-4 0H1V6m13 3h5l4 5v4h-3m-4 0h-2M4 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M4 10h6",
  sales: "M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z",
  requests: "M9 4H5v18h14V4h-4M9 2h6v4H9zM8 11l1 1 2-3m2 2h3m-8 6 1 1 2-3m2 2h3",
  returns: "M9 2 5 6l4 4M5 6h11a6 6 0 0 1 2 12M2 14l6-3 6 3v6l-6 3-6-3Zm0 0 6 3 6-3m-6 3v6",
  more: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  plus: "M5 12h14M12 5v14",
  history: "M3 4v6h6M3 10a9 9 0 1 1 1 7m8-10v6l3 2",
};

function Icon({ name, size = 24 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

const shortcuts = [
  ["sale", "بيع جديد", "/rep/sales/new", "bg-teal-50 text-teal-600"],
  ["payment", "تسجيل دفعة", "/rep/merchants?payment=1", "bg-emerald-50 text-emerald-600"],
  ["people", "التجار", "/rep/merchants", "bg-blue-50 text-blue-600"],
  ["box", "المنتجات", "/rep/products", "bg-violet-50 text-violet-600"],
  ["stock", "مخزون السيارة", "/rep/stock", "bg-orange-50 text-orange-600"],
  ["sales", "مبيعاتي", "/rep/sales", "bg-cyan-50 text-cyan-600"],
  ["requests", "طلباتي", "/rep/requests", "bg-indigo-50 text-indigo-600"],
  ["returns", "المرتجعات", "/rep/returns", "bg-rose-50 text-rose-500"],
] as const;
const extra = [
  ["plus", "طلب تزويد مخزون", "/rep/requests/new", "bg-sky-50 text-sky-700"],
  ["history", "سجل الحركات", "/rep/movements", "bg-slate-100 text-slate-700"],
  ...shortcuts.filter(([icon]) => !["sale", "people", "box"].includes(icon)),
] as const;

export function RepMobileHome({ sales, payments, today }: { sales: number; payments: number; today: string }) {
  return <div className="lg:hidden print:hidden">
    <div className="my-4 border-s-4 border-teal-500 ps-3">
      <h1 className="text-2xl font-extrabold text-chrome">الرئيسية</h1>
      <p className="text-sm font-semibold text-slate-600">لوحة المندوب</p>
    </div>
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-bl from-[#193b62] to-[#071b34] px-4 py-4 text-white shadow-lg shadow-slate-900/10">
      <svg aria-hidden className="absolute left-0 top-0 h-24 w-32" viewBox="0 0 128 96" fill="none" stroke="#2dd4bf"><path d="M-10 80Q48 54 75-10M-10 86Q60 54 92-10M-10 92Q72 55 114-10"/></svg>
      <h2 className="mb-3 text-lg">ملخص اليوم</h2>
      <div className="relative grid grid-cols-2 text-center">
        {([["SALE","المبيعات",sales],["PAYMENT","الدفعات",payments]] as const).map(([type,label,value]) =>
          <a href={"/rep/sales?type="+type+"&from="+today+"&to="+today} key={type} className="min-w-0 px-1 last:border-s last:border-white/40">
            <span className="text-sm font-semibold text-slate-100">{label}</span>
            <strong className="mt-1 block break-words text-[clamp(1rem,5vw,1.4rem)] font-extrabold">{formatCurrencyFromCents(value)}</strong>
          </a>)}
      </div>
    </section>
    <h2 className="mb-3 mt-5 text-lg text-chrome">اختصارات سريعة</h2>
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {shortcuts.map(([icon,label,href,color]) => <a key={icon} href={href} className="flex min-h-[clamp(5rem,11dvh,7rem)] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white px-1 py-2 text-base font-extrabold text-chrome shadow-sm active:bg-slate-100">
        <span className={"rounded-2xl px-3 py-1.5 "+color}><Icon name={icon} size={28} /></span>{label}
      </a>)}
    </div>
  </div>;
}

const tabs = [
  ["home","الرئيسية","/rep"],["people","التجار","/rep/merchants"],
  ["plus","بيع جديد","/rep/sales/new"],["box","المنتجات","/rep/products"],
] as const;

export function RepMobileNav() {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const [open,setOpen] = useState(false);
  const current = tabs.find(([, ,href]) => path === href || (href !== "/rep" && path.startsWith(href+"/")));
  const item = "flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-bold text-[#15304a] aria-[current=page]:text-teal-700";
  return <div className="lg:hidden print:hidden">
    <nav aria-label="تنقل المندوب" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 rounded-t-3xl border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_#14324d14]">
      {tabs.map(([icon,label,href]) => <a key={icon} href={href} aria-current={!open && current?.[0] === icon ? "page" : undefined} className={item}>
        {icon === "plus" ? <span className="-mt-5 grid h-14 w-14 place-items-center rounded-full border-4 border-white bg-teal-500 text-white shadow-md"><Icon name="plus" size={30}/></span> : <Icon name={icon}/>}
        {label}
      </a>)}
      <button type="button" className={item} aria-haspopup="dialog" aria-expanded={open} aria-current={open || !current ? "page" : undefined}
        onClick={() => {sheet.current?.showModal();setOpen(true);}}><Icon name="more"/>المزيد</button>
    </nav>
    <dialog ref={sheet} aria-label="المزيد" onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget)sheet.current?.close();}}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[84dvh] w-full max-w-none overscroll-contain rounded-t-3xl bg-white p-0 text-chrome backdrop:bg-chrome/50">
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-extrabold">المزيد</h2>
          <button type="button" aria-label="إغلاق" className="h-10 w-10 rounded-full bg-slate-100 text-2xl" onClick={()=>sheet.current?.close()}>×</button></div>
        <div className="grid grid-cols-2 gap-2">
          {extra.map(([icon,label,href,color])=><a key={icon} href={href} onClick={()=>sheet.current?.close()} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 text-sm font-bold">
            <span className={"rounded-xl p-2 "+color}><Icon name={icon} size={20}/></span>{label}
          </a>)}
        </div>
      </div>
    </dialog>
  </div>;
}
