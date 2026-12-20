"use server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adjusted } from "./price";
const money = z.number().int().nonnegative().max(2147483647);
const schema = z.object({
  tier: z.enum(["retailPriceCents", "wholesalePriceCents", "superWholesalePriceCents", "all"]),
  percent: z.boolean(),
  delta: z
    .number()
    .int()
    .min(-1000000)
    .max(1000000)
    .refine((n) => n !== 0),
  rows: z
    .array(
      z.object({
        id: z.string().min(1),
        retailPriceCents: money,
        wholesalePriceCents: money,
        superWholesalePriceCents: money,
      }),
    )
    .min(1)
    .max(500),
});
export async function savePrices(value: unknown) {
  const actor = await requireRole([ROLES.ADMIN]);
  const parsed = schema.safeParse(value);
  if (!parsed.success) return false;
  const { tier, percent, delta, rows } = parsed.data;
  if (new Set(rows.map((r) => r.id)).size !== rows.length) return false;
  try {
    await prisma.$transaction(
      async (tx) => {
        const changes = [];
        for (const row of rows.sort((a, b) => a.id.localeCompare(b.id))) {
          const next = adjusted(row, tier, percent, delta);
          if (!next || !(await tx.product.updateMany({ where: row, data: next })).count) throw Error("stale");
          changes.push({ id: row.id, ...next });
        }
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actor.id,
            targetUserId: actor.id,
            action: "BULK_PRODUCT_PRICES",
            oldValue: rows,
            newValue: changes,
          },
        });
      },
      { timeout: 60000 },
    );
  } catch {
    return false;
  }
  revalidatePath("/", "layout");
  return true;
}
