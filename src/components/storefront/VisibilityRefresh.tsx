"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const visibilityKey = "ovi:storefront-visibility";

export function notifyVisibilityChange() {
  try {
    localStorage.setItem(visibilityKey, String(Date.now()));
  } catch {
    // Storage may be disabled. The server has already saved the change.
  }
}

export function onVisibilityChange(refresh: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === visibilityKey) refresh();
  }
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function VisibilityRefresh() {
  const router = useRouter();
  useEffect(() => onVisibilityChange(() => router.refresh()), [router]);
  return null;
}
