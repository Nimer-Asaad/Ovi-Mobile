"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { MERCHANT_STATUSES } from "@/lib/constants";
import { createAccount, setTier, type Result } from "./actions";

interface Merchant {
  id: string;
  businessName: string;
  contactPhone: string | null;
  isSuperWholesale: boolean;
  status: string;
  user: { email: string; isActive: boolean } | null;
}

function Feedback({ result }: { result: Result }) {
  return <p role="status" className={result.error ? "text-sm text-rose-700" : "text-sm text-emerald-700"}>{result.error ?? result.success}</p>;
}

function Member({ merchant }: { merchant: Merchant }) {
  const [result, action, pending] = useActionState(setTier, {});
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <Link className="font-bold text-gold-dark hover:underline" href={"/admin/merchants/" + merchant.id}>{merchant.businessName}</Link>
        <p className="text-sm text-neutral-bg/70">{merchant.user?.email}</p>
        {(merchant.status !== MERCHANT_STATUSES.APPROVED || !merchant.user?.isActive) && <span className="text-xs text-rose-700">الحساب غير متاح للشراء</span>}
      </div>
      <form action={action}>
        <input type="hidden" name="merchantId" value={merchant.id} />
        <input type="hidden" name="tier" value="normal" />
        <Button size="sm" variant="outline" disabled={pending}>إرجاع للجملة العادية</Button>
        <Feedback result={result} />
      </form>
    </div>
  );
}

export function Accounts({ merchants }: { merchants: Merchant[] }) {
  const [selected, setSelected] = useState("");
  const [created, create, creating] = useActionState(async (prev: Result, form: FormData) => {
    const result = await createAccount(prev, form);
    if (result.success) setSelected("");
    return result;
  }, {});
  const [promoted, promote, promoting] = useActionState(setTier, {});
  const members = merchants.filter((m) => m.isSuperWholesale);
  const eligible = merchants.filter((m) => m.user && !m.isSuperWholesale);
  const available = merchants.filter((m) => !m.user);
  const card = "rounded-card border border-navy-soft bg-navy-surface p-5";
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="space-y-5">
        <form action={promote} className={card + " space-y-4"}>
          <h2 className="font-bold">ترقية تاجر معتمد</h2>
          <input name="tier" type="hidden" value="super" />
          <Select name="merchantId" id="upgrade" label="حساب الجملة" required defaultValue="">
            <option value="">اختر التاجر</option>
            {eligible.map((m) => <option key={m.id} value={m.id}>{m.businessName} — {m.user?.email}</option>)}
          </Select>
          <Button disabled={promoting || !eligible.length}>ترقية إلى جملة الجملة</Button>
          <Feedback result={promoted} />
        </form>
        <section className={card}>
          <h2 className="font-bold">حسابات جملة الجملة ({members.length})</h2>
          {!members.length && <p className="mt-3 text-sm text-neutral-bg/60">لم تُضف أي حساب بعد.</p>}
          <div className="divide-y divide-navy-soft">{members.map((m) => <Member key={m.id} merchant={m} />)}</div>
        </section>
      </div>
      <form action={create} className={card + " space-y-4 self-start"}>
        <h2 className="font-bold">إنشاء حساب جملة الجملة</h2>
        <Select name="merchantId" label="سجل التاجر" value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">تاجر جديد</option>
          {available.map((m) => <option key={m.id} value={m.id}>{m.businessName} — {m.contactPhone}</option>)}
        </Select>
        {selected ? <p className="text-sm text-amber-800">سيتمكّن صاحب الحساب من الاطلاع على سجل طلبات هذا التاجر. تأكد من اختيار السجل الصحيح.</p>
          : <Input name="businessName" label="اسم المحل" required minLength={2} />}
        <Input name="name" label="اسم التاجر" required minLength={2} />
        <Input name="email" label="البريد الإلكتروني للدخول" dir="ltr" type="email" required autoComplete="off" />
        <Input name="phone" label="رقم الهاتف (اختياري)" dir="ltr" type="tel" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input name="password" label="كلمة المرور" type="password" minLength={8} required autoComplete="new-password" />
          <Input name="confirmPassword" label="تأكيد كلمة المرور" type="password" minLength={8} required autoComplete="new-password" />
        </div>
        <Button disabled={creating}>{creating ? "جارٍ الإنشاء…" : "إنشاء واعتماد الحساب"}</Button>
        <Feedback result={created} />
      </form>
    </div>
  );
}
