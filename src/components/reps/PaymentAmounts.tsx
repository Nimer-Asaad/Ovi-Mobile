"use client";

import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { formatCurrencyFromCents } from "@/lib/utils";

export function PaymentAmounts({ balanceCents }: { balanceCents?: number }) {
  const [cash, setCash] = useState("");
  const [discount, setDiscount] = useState("");
  const total = Math.round(Number(cash) * 100) + Math.round(Number(discount) * 100);
  return <>
    <Input name="amountCents" type="number" inputMode="decimal" min={0.01} step="0.01" label="المبلغ المقبوض (₪)" required value={cash} onChange={e => setCash(e.target.value)} />
    <Input name="discountCents" type="number" inputMode="decimal" min={0} step="0.01" label="الخصم (₪) · اختياري" placeholder="0.00" value={discount} onChange={e => setDiscount(e.target.value)} />
    <div aria-live="polite" className="rounded-xl bg-cyan-50 p-3 text-sm text-cyan-950 sm:col-span-2">
      <div className="flex justify-between gap-2">إجمالي التخفيض من الدين <strong>{formatCurrencyFromCents(total)}</strong></div>
      {balanceCents !== undefined && <div className="mt-1 flex justify-between gap-2">
        {balanceCents >= total ? "الدين المتبقي" : "رصيد لصالح التاجر"} <strong>{formatCurrencyFromCents(Math.abs(balanceCents - total))}</strong>
      </div>}
      {balanceCents !== undefined && total > balanceCents && Number(discount) > 0 &&
        <p className="mt-1 text-rose-700">المقبوض والخصم معًا يتجاوزان الدين الحالي.</p>}
    </div>
  </>;
}
