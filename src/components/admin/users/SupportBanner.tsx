import { cookies } from "next/headers";
import { SUPPORT_COOKIE } from "@/lib/auth/session-constants";
import { getSession } from "@/lib/auth/session";
import { leaveAccount } from "@/app/admin/users/support-actions";

export async function SupportBanner() {
  if (!(await cookies()).has(SUPPORT_COOKIE)) return null;
  const user = await getSession();
  return <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-950 print:hidden">
    <span>{user?.supportAdminId ? <>أنت تعمل الآن بحساب <bdi>{user.name}</bdi> · <bdi>{user.email}</bdi></> : "انتهت صلاحية وضع المستخدم"}</span>
    <form action={leaveAccount}><button className="rounded-xl bg-chrome px-4 py-2 text-white">العودة لحساب المدير</button></form>
  </div>;
}
