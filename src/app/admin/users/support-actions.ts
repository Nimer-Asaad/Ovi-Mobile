"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { startSupport, finishSupport } from "@/lib/auth/support";
import { getPostLoginRedirect } from "@/lib/auth/redirects";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { startImpersonationAction } from "@/app/admin/reps/actions";
import type { Role } from "@/types";

export async function enterAccount(id: string, _state: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const admin = await requireRole([ROLES.ADMIN]);
  if (admin.supportAdminId || admin.id === id) return { error: "ارجع لحسابك أولًا أو اختر مستخدمًا آخر." };
  const target = await prisma.user.findUnique({
    where: { id },
    select: { isActive: true, role: true, salesRepresentativeProfile: { select: { id: true } }, merchantProfile: { select: { status: true } } },
  });
  if (!target?.isActive || !Object.values<string>(ROLES).includes(target.role)) return { error: "الحساب غير متاح." };
  if (target.role === ROLES.SALES_REPRESENTATIVE) {
    if (!target.salesRepresentativeProfile) return { error: "ملف المندوب غير متاح." };
    return startImpersonationAction(target.salesRepresentativeProfile.id, {}, form);
  }
  await startSupport(admin.id, id, target.role);
  redirect(getPostLoginRedirect({ role: target.role as Role, merchantStatus: target.merchantProfile?.status ?? null }));
}

export async function leaveAccount() {
  const id = await finishSupport();
  redirect(id ? "/admin/users/" + id : "/admin/users");
}
