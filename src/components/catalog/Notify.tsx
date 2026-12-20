"use client";
import { useEffect, useState } from "react";
import { toggleWatch, watching } from "@/app/products/notify";
export function Notify({ id, publicKey }: { id: string; publicKey: string }) {
  const [on, setOn] = useState(false),
    [busy, setBusy] = useState(false),
    [info, setInfo] = useState("");
  useEffect(() => {
    let live = true;
    if ("serviceWorker" in navigator && "PushManager" in window)
      navigator.serviceWorker.ready
        .then((r) => r.pushManager.getSubscription())
        .then((s) => s && watching(id, s.endpoint))
        .then((value) => {
          if (live) setOn(!!value);
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  async function toggle() {
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setInfo("على آيفون أضف المتجر للشاشة الرئيسية وافتحه منها. على أندرويد استخدم Chrome.");
      return;
    }
    setBusy(true);
    setInfo("");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setInfo("اسمح بالإشعارات من إعدادات المتصفح أولاً");
        return;
      }
      await navigator.serviceWorker.register("/ovi-sw.js");
      const r = await navigator.serviceWorker.ready;
      const sub =
        (await r.pushManager.getSubscription()) ??
        (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
      const result = await toggleWatch(id, sub.toJSON(), !on);
      if (result === "on" || result === "off") setOn(result === "on");
      else setInfo(result);
    } catch {
      setInfo("تعذر تغيير التنبيه. تأكد من اتصالك وإذن الإشعارات وحاول مجددًا");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="w-full rounded-xl bg-teal-700 p-3 font-bold text-white"
        onClick={toggle}
      >
        {busy ? "لحظة…" : on ? "✓ التنبيه مفعّل على هذا الجهاز · إلغاء" : "نبّهني على تلفوني عند التوفر"}
      </button>
      <p className="pt-2 text-sm" role="status">
        {info}
      </p>
    </div>
  );
}
