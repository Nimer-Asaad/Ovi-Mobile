"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { getOrCreateMerchantAccount } from "@/lib/accounts";
import { ADMIN_AUDIT_ACTIONS, MERCHANT_STATUSES, ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { SUPER_WHOLESALE_OPTION } from "@/lib/user-labels";
import type { UserActionState } from "./actions";

export async function reviewMerchant(userId: string, choice: string, _state: UserActionState, _form: FormData): Promise<UserActionState> {
  void _state;
  void _form;
  const admin = await requireRole([ROLES.ADMIN]);
  const approved = choice !== "REJECT";
  const isSuperWholesale = choice === SUPER_WHOLESALE_OPTION;
  if (approved && !isSuperWholesale && choice !== ROLES.WHOLESALE_MERCHANT) return { error: "اختر فئة التاجر." };
  const status = approved ? MERCHANT_STATUSES.APPROVED : MERCHANT_STATUSES.REJECTED;
  const id = await prisma.$transaction(async tx => {
    const changed = await tx.merchant.updateMany({
      where: { userId, status: MERCHANT_STATUSES.PENDING, user: { role: ROLES.WHOLESALE_MERCHANT, isActive: true } },
      data: { status, isSuperWholesale, approvedAt: approved ? new Date() : null },
    });
    if (!changed.count) return null;
    const merchant = await tx.merchant.findUniqueOrThrow({ where: { userId }, select: { id: true } });
    if (approved) await getOrCreateMerchantAccount(tx, merchant.id);
    await tx.adminAuditLog.create({ data: {
      adminUserId: admin.id, targetUserId: userId,
      action: approved ? ADMIN_AUDIT_ACTIONS.MERCHANT_APPROVED : ADMIN_AUDIT_ACTIONS.MERCHANT_REJECTED,
      oldValue: { status: MERCHANT_STATUSES.PENDING }, newValue: { status, isSuperWholesale },
    } });
    return merchant.id;
  });
  if (!id) return { error: "تأكد أن الحساب مفعّل والطلب ما زال قيد المراجعة." };
  for (const path of ["/admin", "/admin/users", "/admin/users/" + userId, "/admin/merchants",
    "/admin/merchants/" + id, "/admin/super-wholesale", "/admin/accounts", "/merchant", "/merchant/pending"]) revalidatePath(path);
  return { success: !approved ? "تم رفض الطلب" : isSuperWholesale ? "تم اعتماد تاجر جملة الجملة" : "تم اعتماد تاجر جملة" };
}
