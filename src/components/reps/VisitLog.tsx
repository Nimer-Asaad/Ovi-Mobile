import { prisma } from "@/lib/prisma";
export async function VisitLog({ repId, page = 1, path }: { repId: string; page?: number; path: string }) {
  const rows = await prisma.merchantVisit.findMany({
    where: { repId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 40,
    take: 41,
    include: { merchant: { select: { businessName: true } } },
  });
  return (
    <section className="space-y-3 rounded-2xl border border-navy-soft bg-white p-4">
      <h2 className="font-bold">سجل زيارات التجار</h2>
      {!rows.length && <p>لا توجد زيارات مسجّلة</p>}
      {rows.slice(0, 40).map((v) => (
        <div key={v.id} className="border-t border-navy-soft pt-3">
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{v.merchant.businessName}</strong>
            <time className="text-sm">{v.createdAt.toLocaleString("ar-EG", { timeZone: "Asia/Hebron" })}</time>
          </div>
          <p className="break-words text-sm">{v.note}</p>
        </div>
      ))}
      <div className="flex gap-4">
        {page > 1 && <a href={path + "?p=" + (page - 1)}>الأحدث</a>}
        {rows.length > 40 && <a href={path + "?p=" + (page + 1)}>الأقدم</a>}
      </div>
    </section>
  );
}
