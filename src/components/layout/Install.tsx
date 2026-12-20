"use client";
import { useEffect, useState } from "react";
type InstallEvent = Event & { prompt: () => Promise<void> };
export function Install() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hide, setHide] = useState(true);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/ovi-sw.js").catch(() => {});
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    )
      return;
    const ready = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    const installed = () => setHide(true);
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    try {
      setHide(sessionStorage.getItem("oviInstall") === "hide");
    } catch {
      setHide(false);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  if (hide || (!ios && !prompt)) return null;
  return (
    <div className="flex items-center justify-center gap-3 bg-cyan-100 px-3 py-2 text-sm font-bold text-slate-900 print:hidden">
      {ios ? (
        <span>لتثبيت Ovi افتح المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية»</span>
      ) : (
        <button
          onClick={async () => {
            await prompt?.prompt();
            setPrompt(null);
          }}
        >
          ↓ تثبيت تطبيق Ovi Mobile
        </button>
      )}
      <button
        aria-label="إخفاء"
        className="px-3 text-lg"
        onClick={() => {
          setHide(true);
          try {
            sessionStorage.setItem("oviInstall", "hide");
          } catch {}
        }}
      >
        ×
      </button>
    </div>
  );
}
