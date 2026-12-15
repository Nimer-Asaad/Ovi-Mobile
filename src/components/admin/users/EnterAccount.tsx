"use client";

import { useActionState, useRef } from "react";
import { enterAccount } from "@/app/admin/users/support-actions";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/Button";

export function EnterAccount({ id, name }: { id: string; name: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(enterAccount.bind(null, id), {});
  return <form ref={ref} action={action}>
    <ConfirmDialog
      title="الدخول كالمستخدم"
      description={<p>ستدخل حساب <strong>{name}</strong> بصلاحياته. أي تعديلات تحفظها ستُطبّق على حسابه، وسيُسجّل دخولك في سجل الإدارة.</p>}
      confirmLabel="تأكيد الدخول"
      cancelLabel="إلغاء"
      onConfirm={() => ref.current?.requestSubmit()}
      trigger={open => <Button type="button" disabled={pending} onClick={open}>{pending ? "جارٍ الدخول…" : "الدخول كالمستخدم ←"}</Button>}
    />
    {state.error && <p role="alert" className="mt-2 text-sm text-rose-700">{state.error}</p>}
  </form>;
}
