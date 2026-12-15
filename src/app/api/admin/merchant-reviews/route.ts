import { getSession } from "@/lib/auth/session";
import { ROLES, MERCHANT_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  if ((await getSession())?.role !== ROLES.ADMIN) return new Response(null, { status: 403 });
  const where = { status: MERCHANT_STATUSES.PENDING, user: { role: ROLES.WHOLESALE_MERCHANT } };
  const [count, newest] = await Promise.all([
    prisma.merchant.count({ where }),
    prisma.merchant.findFirst({ where, orderBy: { createdAt: "desc" }, select: { id: true } }),
  ]);
  return Response.json({ count, latest: newest?.id ?? null }, { headers: { "Cache-Control": "private, no-store" } });
}
