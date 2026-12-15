"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const Theme = createContext<{ dark: boolean; toggle: () => void } | null>(null);

export function AdminTheme({ children, initialDark, preference }: {
  children: ReactNode; initialDark: boolean; preference: string;
}) {
  const [dark, setDark] = useState(initialDark);
  function toggle() {
    setDark(!dark);
    document.cookie = preference + "=" + (dark ? "light" : "dark") + "; Path=/admin; Max-Age=31536000; SameSite=Lax";
  }
  return <Theme.Provider value={{ dark, toggle }}>
    <div className={"flex min-h-screen bg-navy-deep print:bg-white" + (dark ? " admin-night" : "")}>{children}</div>
  </Theme.Provider>;
}

export function ThemeSwitch() {
  const theme = useContext(Theme);
  if (!theme) return null;
  const label = theme.dark ? "الوضع الفاتح" : "الوضع الداكن";
  return <button type="button" title={label} aria-label={label} onClick={theme.toggle}
    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 hover:bg-cyan-50">
    <svg aria-hidden width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {theme.dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> :
        <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/>}
    </svg>
  </button>;
}
