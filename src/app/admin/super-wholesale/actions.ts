"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrCreateMerchantAccount } from "@/lib/accounts";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { MERCHANT_STATUSES, ROLES } from "@/lib/constants";
import { registerMerchantSchema } from "@/lib/validation/auth";

export type Result = { error?: string; success?: string };

function refreshAccounts() {
  for (const path of ["/admin/super-wholesale", "/admin/merchants", "/admin/users", "/admin/orders/new", "/merchant"]) {
    revalidatePath(path);
  }
}

export async function createAccount(_: Result, form: FormData): Promise<Result> {
  await requireRole([ROLES.ADMIN]);
  const merchantId = String(form.get("merchantId") ?? "").trim();
  const parsed = registerMerchantSchema.safeParse({
    businessName: merchantId ? "existing" : String(form.get("businessName") ?? "").trim(),
    name: String(form.get("name") ?? "").trim(),
    email: String(form.get("email") ?? "").trim(),
    phone: String(form.get("phone") ?? "").trim() || undefined,
    password: form.get("password"),
    confirmPassword: form.get("confirmPassword"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "تحقق من بيانات الحساب" };
  const { name, email, phone, businessName, password } = parsed.data;
  const passwordHash = hashPassword(password);
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, phone, passwordHash, role: ROLES.WHOLESALE_MERCHANT },
        select: { id: true },
      });
      const data = { userId: user.id, isSuperWholesale: true, status: MERCHANT_STATUSES.APPROVED };
      if (merchantId) {
        const updated = await tx.merchant.updateMany({
          where: { id: merchantId, userId: null, status: MERCHANT_STATUSES.APPROVED },
          data,
        });
        if (!updated.count) throw new Error("MERCHANT_UNAVAILABLE");
      }
      const id = merchantId || (await tx.merchant.create({
        data: { ...data, businessName, approvedAt: new Date() }, select: { id: true },
      })).id;
      await getOrCreateMerchantAccount(tx, id);
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "البريد الإلكتروني أو بيانات الحساب مستخدمة مسبقًا." };
    }
    if (error instanceof Error && error.message === "MERCHANT_UNAVAILABLE") {
      return { error: "التاجر غير معتمد أو لديه حساب دخول بالفعل." };
    }
    throw error;
  }
  refreshAccounts();
  return { success: "تم إنشاء حساب جملة الجملة لـ " + email };
}

export async function setTier(_: Result, form: FormData): Promise<Result> {
  await requireRole([ROLES.ADMIN]);
  const id = String(form.get("merchantId") ?? "");
  const tier = z.enum(["super", "normal"]).safeParse(form.get("tier"));
  if (!id || !tier.success) return { error: "اختر تاجرًا معتمدًا." };
  const enabled = tier.data === "super";
  const result = await prisma.merchant.updateMany({
    where: {
      id, isSuperWholesale: !enabled,
      ...(enabled ? {
        status: MERCHANT_STATUSES.APPROVED,
        user: { role: ROLES.WHOLESALE_MERCHANT, isActive: true },
      } : {}),
    },
    data: { isSuperWholesale: enabled },
  });
  if (!result.count) return { error: "تعذر تغيير الفئة. تحقق من حالة الحساب وحدّث الصفحة." };
  refreshAccounts();
  return { success: enabled ? "تم تفعيل جملة الجملة." : "تمت العودة إلى الجملة العادية." };
}

export async function savePrices(_: Result, form: FormData): Promise<Result> {
  await requireRole([ROLES.ADMIN]);
  const changes = [];
  for (const [key, value] of form) {
    if (!key.startsWith("price-")) continue;
    const id = key.slice(6);
    const before = Number(form.get("before-" + id));
    const raw = String(value).trim();
    const cents = Math.round(Number(raw) * 100);
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || cents < 1 || cents > 2147483647 || !Number.isInteger(before)) {
      return { error: "أدخل سعرًا أكبر من صفر وبدقة منزلتين عشريتين كحد أقصى." };
    }
    if (before !== cents) changes.push({ id, before, cents });
  }
  if (!changes.length) return { success: "لا توجد أسعار جديدة للحفظ." };
  try {
    await prisma.$transaction(changes.map(({ id, before, cents }) => prisma.product.update({
      where: { id, superWholesalePriceCents: before, wholesalePriceCents: { gte: cents } },
      data: { superWholesalePriceCents: cents }, select: { id: true },
    })));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return { error: "لم يُحفظ أي تعديل. تغيّر سعر منتج أو تجاوز أحد الأسعار سعر الجملة. حدّث الصفحة." };
    }
    throw error;
  }
  for (const path of ["/admin/super-wholesale/prices", "/admin/products", "/products", "/", "/cart", "/checkout", "/wishlist"]) {
    revalidatePath(path);
  }
  revalidatePath("/products/[sku]", "page");
  return { success: "تم حفظ الأسعار المعدّلة (" + changes.length + ")." };
}
