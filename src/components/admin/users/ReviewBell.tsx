"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function ReviewBell() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [notify, setNotify] = useState(false);
  useEffect(() => {
    let active = true;
    let latest: string | null | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    let request = 0;
    async function refresh() {
      if (document.hidden) return;
      const seq = ++request;
      try {
        const response = await fetch("/api/admin/merchant-reviews", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (!active || seq !== request) return;
        setCount(data.count);
        if (data.latest && latest !== undefined && data.latest !== latest && data.count > previousCount) {
          setNotify(true);
          clearTimeout(timeout);
          timeout = setTimeout(() => setNotify(false), 8000);
        }
        if (!data.count) setNotify(false);
        latest = data.latest;
        previousCount = data.count;
      } catch { /* Retry on the next poll. */ }
    }
    let previousCount = 0;
    void refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("merchant-reviewed", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(timeout);
      window.removeEventListener("merchant-reviewed", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return <Link onClick={() => { if (location.pathname + location.search === "/admin/users?merchantStatus=PENDING") router.refresh(); }} href="/admin/users?merchantStatus=PENDING" aria-label={"طلبات اعتماد التجار المعلّقة " + count}
    title="طلبات اعتماد التجار" className="relative flex h-10 items-center gap-2 rounded-xl bg-slate-100 px-3 text-sm font-bold text-chrome hover:bg-cyan-50">
    <svg width="20" height="20" aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3a7 7 0 0 0-7 7v4l-2 4h18l-2-4v-4a7 7 0 0 0-7-7ZM10 21h4M12 3V1"/>
    </svg>
    <span className="hidden xl:inline">طلبات الاعتماد</span>
    {count > 0 && <span className="absolute -end-1 -top-1 rounded-full bg-rose-700 px-1.5 text-xs text-white">{count}</span>}
    {notify && <span role="status" className="fixed inset-x-4 top-20 mx-auto max-w-sm rounded-xl bg-chrome p-4 text-center text-white shadow-xl">وصل طلب تاجر جديد · عرض الطلبات ←</span>}
  </Link>;
}
