"use server";
import { requireApprovedMerchant } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { available, pushService } from "@/lib/restock";
import { z } from "zod";
import { revalidatePath } from "next/cache";
export async function toggleWatch(productId: string, input: unknown, enable: boolean) {
  const user = await requireApprovedMerchant();
  if (user.supportAdminId) return "فعّل الإشعارات من حساب التاجر نفسه";
  const parsed = z
    .object({
      endpoint: z.string().max(1600).refine(pushService),
      keys: z.object({
        auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
        p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
      }),
    })
    .safeParse(input);
  if (!parsed.success) return "هذا المتصفح غير مدعوم، جرّب Chrome أو Safari";
  const { endpoint, keys } = parsed.data;
  if (!enable) {
    await prisma.restockWatch.deleteMany({ where: { userId: user.id, productId, endpoint } });
    return "off";
  }
  const product = await prisma.product.findFirst({
    where: { id: productId, isActive: true, isStorefrontVisible: true, NOT: available },
    select: { id: true },
  });
  if (!product) {
    revalidatePath("/products/[sku]", "page");
    return "تغيّر توفر المنتج، حدّث الصفحة";
  }
  const data = { userId: user.id, productId, endpoint, ...keys, attempts: 0, nextTry: new Date() };
  await prisma.restockWatch.upsert({
    where: { endpoint_productId: { endpoint, productId } },
    create: data,
    update: data,
  });
  return "on";
}
export async function watching(productId: string, endpoint: string) {
  const user = await requireApprovedMerchant();
  return !!(await prisma.restockWatch.count({ where: { userId: user.id, productId, endpoint } }));
}
