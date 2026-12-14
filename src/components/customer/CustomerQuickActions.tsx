import Link from "next/link";

const actions = [
  { href: "/orders", title: "طلباتي", path: "M5 3h14v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 5h6" },
  { href: "/wishlist", title: "المفضلة", path: "M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6z" },
  { href: "/cart", title: "السلة", path: "M2 3h3l3 13h11l3-10H6m4 14h.1m7 0h.1" },
];

export function CustomerQuickActions() {
  return <nav aria-label="اختصارات حسابي" className="grid grid-cols-3 gap-2 sm:gap-4">
    {actions.map(action => <Link key={action.href} href={action.href}
      className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-sm font-extrabold shadow-sm hover:border-cyan-600 sm:flex-row sm:gap-4 sm:p-5 sm:text-base">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-50 text-cyan-800">
        <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={action.path}/></svg>
      </span>
      {action.title}<span aria-hidden className="ms-auto hidden text-xl text-slate-500 sm:block">‹</span>
    </Link>)}
  </nav>;
}
