"use client";
import { useState } from "react";
import { adjusted, tiers, type Tier, type Prices } from "./price";
import { savePrices } from "./action";
import { useRouter } from "next/navigation";
type Row = Prices & { id: string; label: string; category: string };
const field = "rounded-xl border border-navy-soft bg-white p-3 min-w-0";
const keys = Object.keys(tiers) as Tier[];
export function PriceEditor({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [tier, setTier] = useState<Tier | "all">("retailPriceCents"),
    [q, search] = useState(""),
    [category, filter] = useState("");
  const [mode, setMode] = useState("+%"),
    [amount, setAmount] = useState(""),
    [selected, select] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [review, setReview] = useState(false);
  const percent = mode.endsWith("%");
  const delta = Math.round(Number(amount) * 100) * (mode.startsWith("-") ? -1 : 1);
  const chosen = rows.filter((p) => selected.includes(p.id));
  const filtered = rows.filter(
    (p) => (!category || p.category === category) && p.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const valid =
    chosen.length > 0 &&
    chosen.length <= 500 &&
    Number(amount) > 0 &&
    /^\d+(?:\.\d{1,2})?$/.test(amount) &&
    !!delta &&
    Math.abs(delta) <= 1000000 &&
    chosen.every((p) => adjusted(p, tier, percent, delta));
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      if (
        await savePrices({
          tier,
          percent,
          delta,
          rows: chosen.map(({ id, wholesalePriceCents, retailPriceCents, superWholesalePriceCents }) => ({
            id,
            wholesalePriceCents,
            retailPriceCents,
            superWholesalePriceCents,
          })),
        })
      ) {
        setMessage("تم تعديل " + chosen.length + " منتج");
        select([]);
        setReview(false);
        setAmount("");
        router.refresh();
      } else setMessage("تعذّر الحفظ. حدّث الصفحة وراجع الأسعار.");
    } catch {
      setMessage("انقطع الاتصال، راجع الأسعار قبل إعادة المحاولة");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">تعديل الأسعار الجماعي</h1>
      <fieldset disabled={busy} className="space-y-4">
        {!review && (
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              className={field}
              placeholder="اسم المنتج أو الرمز"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="القسم" className={field} value={category} onChange={(e) => filter(e.target.value)}>
              <option value="">كل الأقسام</option>
              {[...new Set(rows.map((p) => p.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button className={field} onClick={() => select([...new Set([...selected, ...filtered.map((p) => p.id)])])}>
              تحديد النتائج ({filtered.length})
            </button>
            <select
              aria-label="نوع السعر"
              className={field}
              value={tier}
              onChange={(e) => setTier(e.target.value as Tier | "all")}
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {tiers[k]}
                </option>
              ))}
              <option value="all">كل الأسعار</option>
            </select>
            <select className={field} aria-label="نوع التعديل" value={mode} onChange={(e) => setMode(e.target.value)}>
              {["+%", "-%", "+₪", "-₪"].map((m) => (
                <option key={m} value={m}>
                  {m[0] === "+" ? "زيادة" : "تخفيض"} {m[1]}
                </option>
              ))}
            </select>
            <input
              className={field}
              type="number"
              min="0"
              step="0.01"
              placeholder="القيمة"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <strong>المحدد {chosen.length} / 500</strong>
          <button className={field} onClick={() => (review ? setReview(false) : select([]))}>
            {review ? "رجوع للتعديل" : "إلغاء التحديد"}
          </button>
          <button
            className="rounded-xl bg-teal-700 p-3 font-bold text-white disabled:opacity-40"
            disabled={!valid}
            onClick={() => (review ? save() : (setMessage(""), setReview(true)))}
          >
            {busy ? "جارٍ الحفظ" : review ? "تأكيد تعديل الأسعار" : "مراجعة المحدد"}
          </button>
        </div>
        <p role="status">{message}</p>
        <p className="text-sm">السعر يجب أن يكون موجباً. المفرق ≥ الجملة ≥ جملة الجملة. أي تعارض يمنع حفظ المجموعة.</p>
        <div className={field + " max-h-[60vh] overflow-auto"}>
          <table className="w-full text-start text-sm">
            <thead className="sticky top-0 bg-white">
              <tr>
                <th className="p-3 text-start">المنتج</th>
                {keys.map((k) => (
                  <th key={k}>{tiers[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(review ? chosen : filtered).map((p) => {
                const checked = selected.includes(p.id),
                  next = checked ? adjusted(p, tier, percent, delta) : p;
                return (
                  <tr key={p.id} className="border-t border-navy-soft">
                    <td className="py-3">
                      <label>
                        <input
                          type="checkbox"
                          disabled={review}
                          checked={checked}
                          onChange={() => select(checked ? selected.filter((id) => id !== p.id) : [...selected, p.id])}
                        />{" "}
                        {p.label}
                      </label>
                    </td>
                    {keys.map((k) => (
                      <td className="p-2 text-center" key={k}>
                        <bdi>{(p[k] / 100).toFixed(2)}</bdi>
                        {!next ? (
                          <strong className="block text-rose-600">تعارض</strong>
                        ) : (
                          next[k] !== p[k] && (
                            <strong className="block text-teal-700">← {(next[k] / 100).toFixed(2)}</strong>
                          )
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </fieldset>
    </div>
  );
}
