"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { SUPER_WHOLESALE_OPTION, userRoleOption } from "@/lib/user-labels";
import { ROLES, MERCHANT_STATUSES, ADMIN_AUDIT_ACTIONS } from "@/lib/constants";
import { changeableRoleSchema } from "@/lib/validation/user";
import { ensureRepProfile, deactivateRepProfile } from "@/lib/reps";

export interface UserActionState {
  error?: string;
  success?: string;
}

export interface ResetPasswordState {
  error?: string;
  /** Present only on success — the admin must copy this now, it's never
   * shown again and never emailed automatically (no email-sending
   * infrastructure exists in this app; the admin relays it themselves,
   * same convention as the walk-in account login-creation flow). */
  generatedPassword?: string;
}

function revalidateUserPaths(userId: string): void {
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin");
}

/** Counts ADMIN users who could still sign in and manage the system if
 * `excludingUserId` were changed/disabled right now — the shared guard
 * behind both "last admin" protections below. */
async function countOtherActiveAdmins(excludingUserId: string): Promise<number> {
  return prisma.user.count({
    where: { role: ROLES.ADMIN, isActive: true, id: { not: excludingUserId } },
  });
}

/** Changes a user's role. Requires confirmation client-side (see
 * RoleChangeForm) before this ever runs. Refuses to: leave the system with
 * zero active admins, or let an admin demote themselves away from ADMIN —
 * both checked against real DB state, not just against the request. */
export async function changeUserRole(
  targetUserId: string,
  newRole: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState requires this signature
  _prevState: UserActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- role comes from the bound newRole arg, not the form
  _formData: FormData,
): Promise<UserActionState> {
  const admin = await requireRole([ROLES.ADMIN]);

  const superTier = newRole === SUPER_WHOLESALE_OPTION;
  const parsed = changeableRoleSchema.safeParse(superTier ? ROLES.WHOLESALE_MERCHANT : newRole);
  if (!parsed.success) {
    return { error: "دور غير صالح" };
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, role: true, isActive: true, merchantProfile: { select: { status: true, isSuperWholesale: true } } },
  });
  if (!target) {
    return { error: "المستخدم غير موجود" };
  }

  if (superTier && (!target.isActive || target.role !== ROLES.WHOLESALE_MERCHANT || target.merchantProfile?.status !== MERCHANT_STATUSES.APPROVED)) {
    return { error: "جملة الجملة متاحة فقط لتاجر معتمد وحسابه مفعّل." };
  }

  if (userRoleOption(target.role, target.merchantProfile) === newRole && !(parsed.data === ROLES.WHOLESALE_MERCHANT && !target.merchantProfile)) {
    return { error: "المستخدم لديه هذا الدور بالفعل" };
  }

  if (target.role === ROLES.ADMIN && parsed.data !== ROLES.ADMIN) {
    if (targetUserId === admin.id) {
      return { error: "لا يمكنك تغيير دورك الخاص بعيداً عن مدير" };
    }
    const remaining = await countOtherActiveAdmins(targetUserId);
    if (remaining === 0) {
      return { error: "لا يمكن إزالة آخر مدير نشط في النظام" };
    }
  }

  const saved = await prisma.$transaction(async (tx) => {
    const locked = await tx.user.updateMany({
      where: { id: targetUserId, role: target.role, ...(superTier ? { isActive: true } : {}) },
      data: { role: parsed.data },
    });
    if (!locked.count) return false;
    if (superTier) {
      const changed = await tx.merchant.updateMany({
        where: { userId: targetUserId, status: MERCHANT_STATUSES.APPROVED, isSuperWholesale: false },
        data: { isSuperWholesale: true },
      });
      if (!changed.count) return false;
    } else if (parsed.data === ROLES.WHOLESALE_MERCHANT && !target.merchantProfile) {
      await tx.merchant.create({ data: { userId: targetUserId, businessName: target.name, status: MERCHANT_STATUSES.PENDING } });
    } else if (target.merchantProfile) {
      await tx.merchant.update({ where: { userId: targetUserId }, data: { isSuperWholesale: false } });
    }

    // Keep the SalesRepresentative table (which the Reps admin page and every
    // rep-facing feature actually read from) in sync with the role change —
    // otherwise promoting a user only changes their badge and they never show
    // up as a rep. See ensureRepProfile/deactivateRepProfile for details.
    let repProfileCreated = false;
    if (parsed.data === ROLES.SALES_REPRESENTATIVE) {
      const result = await ensureRepProfile(tx, targetUserId);
      repProfileCreated = result.created;
    } else if (target.role === ROLES.SALES_REPRESENTATIVE) {
      await deactivateRepProfile(tx, targetUserId);
    }

    await tx.adminAuditLog.create({
      data: {
        adminUserId: admin.id,
        targetUserId,
        action: ADMIN_AUDIT_ACTIONS.ROLE_CHANGED,
        oldValue: { role: target.role, isSuperWholesale: target.merchantProfile?.isSuperWholesale ?? false },
        newValue: { role: parsed.data, isSuperWholesale: superTier },
      },
    });

    if (repProfileCreated) {
      await tx.adminAuditLog.create({
        data: {
          adminUserId: admin.id,
          targetUserId,
          action: ADMIN_AUDIT_ACTIONS.REP_PROFILE_CREATED,
          oldValue: {},
          newValue: { role: parsed.data },
        },
      });
    }
    return true;
  });
  if (!saved) return { error: "تغيّرت بيانات الحساب، حدّث الصفحة وحاول مجددًا." };
  revalidatePath("/admin/merchants");
  revalidatePath("/admin/super-wholesale");
  revalidateUserPaths(targetUserId);
  revalidatePath("/admin/reps");

  return { success: "تم تغيير الدور بنجاح" };
}

/** Toggles a user's active/disabled status. Refuses to let an admin disable
 * their own account, or disable the last active admin. */
export async function toggleUserActive(
  targetUserId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState requires this signature
  _prevState: UserActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- no form fields needed, target comes from the bound arg
  _formData: FormData,
): Promise<UserActionState> {
  const admin = await requireRole([ROLES.ADMIN]);

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, isActive: true },
  });
  if (!target) {
    return { error: "المستخدم غير موجود" };
  }

  const willDisable = target.isActive;

  if (willDisable) {
    if (targetUserId === admin.id) {
      return { error: "لا يمكنك إيقاف حسابك الخاص" };
    }
    if (target.role === ROLES.ADMIN) {
      const remaining = await countOtherActiveAdmins(targetUserId);
      if (remaining === 0) {
        return { error: "لا يمكن إيقاف آخر مدير نشط في النظام" };
      }
    }
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: targetUserId }, data: { isActive: !target.isActive } }),
    prisma.adminAuditLog.create({
      data: {
        adminUserId: admin.id,
        targetUserId,
        action: willDisable ? ADMIN_AUDIT_ACTIONS.ACCOUNT_DISABLED : ADMIN_AUDIT_ACTIONS.ACCOUNT_ENABLED,
        oldValue: { isActive: target.isActive },
        newValue: { isActive: !target.isActive },
      },
    }),
    // Kill every existing session immediately on disable — getSession()
    // also rejects isActive:false users as a backstop, but this means a
    // disabled user's very next request is rejected outright rather than
    // relying solely on that lazy check.
    ...(willDisable ? [prisma.session.deleteMany({ where: { userId: targetUserId } })] : []),
  ]);

  revalidateUserPaths(targetUserId);

  return { success: willDisable ? "تم إيقاف الحساب" : "تم تفعيل الحساب" };
}

/** Generates a new random password server-side, hashes it, and replaces
 * the target user's passwordHash — the admin sees it exactly once in the
 * response and relays it to the user themselves (e.g. by phone/WhatsApp).
 * Works regardless of the user's current registration method: a
 * Google-only account (no prior passwordHash) simply gains an email/
 * password login alongside Google, it doesn't disable Google sign-in.
 * Every existing session is killed immediately, same as account
 * disable — an old session shouldn't outlive a password reset. */
export async function resetUserPassword(
  targetUserId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState requires this signature
  _prevState: ResetPasswordState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- no form fields needed, target comes from the bound arg
  _formData: FormData,
): Promise<ResetPasswordState> {
  const admin = await requireRole([ROLES.ADMIN]);

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });
  if (!target) {
    return { error: "المستخدم غير موجود" };
  }

  const generatedPassword = randomBytes(9).toString("base64url");
  const passwordHash = hashPassword(generatedPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: targetUserId }, data: { passwordHash } }),
    prisma.adminAuditLog.create({
      data: {
        adminUserId: admin.id,
        targetUserId,
        action: ADMIN_AUDIT_ACTIONS.PASSWORD_RESET,
        // Never store the password itself in the audit log, only that a
        // reset happened and by whom — matches the existing convention of
        // this table (oldValue/newValue store state, never secrets).
        oldValue: {},
        newValue: {},
      },
    }),
    prisma.session.deleteMany({ where: { userId: targetUserId } }),
  ]);

  revalidateUserPaths(targetUserId);

  return { generatedPassword };
}
