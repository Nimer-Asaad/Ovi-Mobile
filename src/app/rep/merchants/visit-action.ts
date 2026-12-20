"use server";
import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
export async function recordVisit(merchantId: string, _prev: string, data: FormData) {
  const { repId, realUser } = await requireEffectiveRepresentative();
  const note = String(data.get("note") || "").trim();
  if (note.length > 400) return "الملاحظة طويلة";
  const count = await prisma.$executeRaw`INSERT INTO "MerchantVisit" (id,"merchantId","repId","actorId",note)
 SELECT ${crypto.randomUUID()},id,${repId},${realUser.id},${note} FROM merchants WHERE id=${merchantId} AND "assignedRepId"=${repId}`;
  if (!count) return "التاجر غير مخصص لك";
  revalidatePath("/rep/merchants");
  return "تم تسجيل الزيارة";
}
