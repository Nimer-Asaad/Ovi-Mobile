import "server-only";
import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { ADMIN_AUDIT_ACTIONS, ROLES } from "@/lib/constants";
import { SUPPORT_COOKIE, SESSION_COOKIE_NAME, IMPERSONATION_COOKIE_NAME } from "./session-constants";

// Enforce timeout on the server. Keep the handle until explicit exit so a
// stale page cannot silently fall back to administrator privileges.
const TTL = 30 * 60;
function supportId(session: string, token: string) {
  return createHash("sha256").update(JSON.stringify(["support", session, token])).digest("hex");
}

export async function startSupport(adminUserId: string, targetUserId: string, role: string) {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!session || jar.has(SUPPORT_COOKIE)) throw new Error("Invalid support session");
  const token = randomBytes(32).toString("hex");
  await prisma.adminAuditLog.create({ data: {
    id: supportId(session, token), adminUserId, targetUserId,
    action: ADMIN_AUDIT_ACTIONS.SUPPORT_STARTED, newValue: { role },
  } });
  jar.delete(IMPERSONATION_COOKIE_NAME);
  jar.set(SUPPORT_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
}

// The random handle is usable only with the original live admin session.
// Recheck the target, role, expiry and explicit revocation on every request.
export async function supportUser(session: string, token: string, admin: { id: string; role: string }) {
  if (admin.role !== ROLES.ADMIN || !/^[a-f0-9]{64}$/.test(token)) return null;
  const id = supportId(session, token);
  const [entry, ended] = await Promise.all([
    prisma.adminAuditLog.findFirst({
      where: { id, adminUserId: admin.id, action: ADMIN_AUDIT_ACTIONS.SUPPORT_STARTED, createdAt: { gt: new Date(Date.now() - TTL * 1000) } },
      select: { newValue: true, targetUser: { select: { id: true, role: true, name: true, email: true, isActive: true,
        merchantProfile: { select: { status: true, isSuperWholesale: true } } } } },
    }),
    prisma.adminAuditLog.findUnique({ where: { id: "end-" + id }, select: { id: true } }),
  ]);
  if (ended || !entry?.targetUser.isActive || (entry.newValue as {role?: string} | null)?.role !== entry.targetUser.role) return null;
  return entry.targetUser;
}

export async function finishSupport() {
  const jar = await cookies();
  const session = jar.get(SESSION_COOKIE_NAME)?.value;
  const token = jar.get(SUPPORT_COOKIE)?.value;
  if (!session || !token) { jar.delete(SUPPORT_COOKIE); return null; }
  const id = supportId(session, token);
  const entry = await prisma.adminAuditLog.findFirst({
    where: { id, action: ADMIN_AUDIT_ACTIONS.SUPPORT_STARTED },
    select: { adminUserId: true, targetUserId: true },
  });
  if (entry) {
    await prisma.adminAuditLog.upsert({
      where: { id: "end-" + id }, update: {},
      create: { ...entry, id: "end-" + id, action: ADMIN_AUDIT_ACTIONS.SUPPORT_ENDED },
    });
  }
  jar.delete(SUPPORT_COOKIE);
  return entry?.targetUserId;
}
