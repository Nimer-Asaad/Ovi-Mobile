"use client";
import { useActionState } from "react";
import { recordVisit } from "./visit-action";
export function Visit({ id }: { id: string }) {
  const [result, save, busy] = useActionState(recordVisit.bind(null, id), "");
  return (
    <details className="rounded-xl border border-navy-soft p-3 text-sm">
      <summary className="cursor-pointer font-bold">تسجيل زيارة</summary>
      <form action={save} className="mt-3 flex flex-wrap items-center gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg border p-2"
          name="note"
          maxLength={400}
          placeholder="نتيجة الزيارة (اختياري)"
        />
        <button className="rounded-lg bg-teal-700 px-4 py-2 text-white" disabled={busy}>
          {busy ? "جارٍ الحفظ" : "حفظ الزيارة"}
        </button>
      </form>
      <span role="status">{result}</span>
    </details>
  );
}
