"use client";

import { useState, useTransition } from "react";
import { setProductStorefrontVisibility } from "@/app/admin/products/actions";
import { notifyVisibilityChange } from "@/components/storefront/VisibilityRefresh";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function StorefrontToggle({ id, initialVisible }: { id: string; initialVisible: boolean }) {
  const [visible, setVisible] = useState(initialVisible);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function toggle() {
    setFailed(false);
    startTransition(async () => {
      try {
        const saved = await setProductStorefrontVisibility(id, !visible);
        if (saved !== !visible) {
          setFailed(true);
          return;
        }
        setVisible(saved);
        notifyVisibilityChange();
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div className="mt-2 flex flex-col items-start gap-2" dir="rtl" aria-live="polite">
      <Badge variant={visible ? "gold" : "neutral"}>
        {visible ? "ظاهر بالمتجر" : "مخفي عن المتجر"}
      </Badge>
      <Button type="button" variant="outline" size="sm" className="whitespace-nowrap"
        disabled={pending} onClick={toggle}>
        {pending ? "جارٍ الحفظ…" : visible ? "إخفاء من المتجر" : "إظهار في المتجر"}
      </Button>
      {failed && <span role="alert" className="text-xs text-rose-700">تعذر تأكيد الحفظ. حاول مجددًا.</span>}
    </div>
  );
}
