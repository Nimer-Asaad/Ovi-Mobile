import { RoleChangeForm } from "./[id]/RoleChangeForm";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { AdminTable, AdminTableHead, AdminTableBody, AdminEmptyRow } from "@/components/admin/AdminTable";
import { UserAvatar } from "@/components/admin/users/UserAvatar";
import { formatCurrencyFromCents } from "@/lib/utils";
import { ROLES, REGISTRATION_METHODS, MERCHANT_STATUSES } from "@/lib/constants";
import {
  getRoleLabel,
  SUPER_WHOLESALE_OPTION,
  userRoleOption,
  merchantPricingLabel,
  getRoleBadgeVariant,
  getRegistrationMethodLabel,
  getRegistrationMethod,
} from "@/lib/user-labels";
import { getMerchantStatusLabel, getMerchantStatusBadgeVariant } from "@/lib/merchant-labels";

const PAGE_SIZE = 20;

const SORT_OPTIONS = {
  newest: { label: "الأحدث تسجيلاً", orderBy: { createdAt: "desc" as const } },
  name: { label: "الاسم", orderBy: { name: "asc" as const } },
  lastLogin: { label: "آخر تسجيل دخول", orderBy: { lastLoginAt: { sort: "desc" as const, nulls: "last" as const } } },
};

type SortKey = keyof typeof SORT_OPTIONS;

interface AdminUsersPageProps {
  searchParams: Promise<{
    q?: string;
    role?: string;
    regMethod?: string;
    merchantStatus?: string;
    accountStatus?: string;
    sort?: string;
    page?: string;
  }>;
}

const ALLOWED_ROLES: readonly string[] = [...Object.values(ROLES), SUPER_WHOLESALE_OPTION];
const ALLOWED_MERCHANT_STATUSES: readonly string[] = Object.values(MERCHANT_STATUSES);
const ALLOWED_ACCOUNT_STATUSES = ["active", "inactive"] as const;
const ALLOWED_REGISTRATION_METHODS: readonly string[] = Object.values(REGISTRATION_METHODS);

/** Every filter value from the URL is checked against a fixed allowlist
 * before it ever reaches a Prisma `where` clause — an unrecognized value is
 * treated as "no filter" rather than passed through, even though Prisma
 * itself always parameterizes values (so this isn't an injection vector),
 * matching this admin page's own validated-input standard. */
function pickAllowed<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const params = await searchParams;
  const trimmedQuery = params.q?.trim();
  const sortKey: SortKey = params.sort && params.sort in SORT_OPTIONS ? (params.sort as SortKey) : "newest";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const role = pickAllowed(params.role, ALLOWED_ROLES);
  const accountStatus = pickAllowed(params.accountStatus, ALLOWED_ACCOUNT_STATUSES);
  const regMethod = pickAllowed(params.regMethod, ALLOWED_REGISTRATION_METHODS);
  const merchantStatus = pickAllowed(params.merchantStatus, ALLOWED_MERCHANT_STATUSES);

  const reviewing = merchantStatus === MERCHANT_STATUSES.PENDING;
  const where = {
    ...(role ? { role: role === SUPER_WHOLESALE_OPTION ? ROLES.WHOLESALE_MERCHANT : role } : {}),
    ...(role === SUPER_WHOLESALE_OPTION ? { AND: [{ merchantProfile: { isSuperWholesale: true } }] } : {}),
    ...(role === ROLES.WHOLESALE_MERCHANT ? { AND: [{ OR: [{ merchantProfile: null }, { merchantProfile: { isSuperWholesale: false } }] }] } : {}),
    ...(accountStatus === "active" ? { isActive: true } : {}),
    ...(accountStatus === "inactive" ? { isActive: false } : {}),
    ...(regMethod === REGISTRATION_METHODS.GOOGLE ? { passwordHash: null } : {}),
    ...(regMethod === REGISTRATION_METHODS.EMAIL_PASSWORD ? { passwordHash: { not: null } } : {}),
    ...(reviewing && !role ? { role: ROLES.WHOLESALE_MERCHANT } : {}),
    ...(merchantStatus ? { merchantProfile: { status: merchantStatus } } : {}),
    ...(trimmedQuery
      ? {
          OR: [
            { name: { contains: trimmedQuery, mode: "insensitive" as const } },
            { email: { contains: trimmedQuery, mode: "insensitive" as const } },
            { phone: { contains: trimmedQuery, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [totalCount, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: SORT_OPTIONS[sortKey].orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        passwordHash: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        merchantProfile: { select: { businessName: true, status: true, isSuperWholesale: true } },
      },
    }),
  ]);

  // One grouped aggregate for this page's users only — never one query per
  // row — so this stays flat regardless of total user count.
  const userIds = users.map((user) => user.id);
  const orderAggregates =
    userIds.length > 0
      ? await prisma.order.groupBy({
          by: ["customerId"],
          where: { customerId: { in: userIds } },
          _count: { _all: true },
          _sum: { totalCents: true },
        })
      : [];
  const aggregateByUserId = new Map(
    orderAggregates.map((row) => [row.customerId, { count: row._count._all, totalCents: row._sum.totalCents ?? 0 }]),
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  function buildUrl(overrides: Record<string, string | undefined>): string {
    const next = new URLSearchParams();
    const current = { ...params, ...overrides };
    for (const [key, value] of Object.entries(current)) {
      if (value) next.set(key, value);
    }
    const qs = next.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={reviewing ? "طلبات اعتماد التجار" : "المستخدمون"} subtitle={reviewing ? "اختر فئة السعر ثم أكّد القرار · " + totalCount + " طلب" : "إدارة الحسابات وصلاحيات الدخول · " + totalCount + " مستخدم"}
        actions={<Link className="rounded-xl bg-chrome px-4 py-2 text-sm font-bold text-white" href={reviewing ? "/admin/users" : "/admin/users?merchantStatus=PENDING"}>{reviewing ? "كل المستخدمين" : "طلبات الاعتماد"}</Link>} />

      {!reviewing && <form method="GET" className="grid grid-cols-1 gap-4 rounded-card border border-navy-soft bg-navy-surface p-4 sm:grid-cols-2 xl:grid-cols-4 shadow-sm">
        <div className="xl:col-span-2">
          <Input name="q" label="بحث بالاسم أو البريد أو الهاتف" defaultValue={trimmedQuery ?? ""} />
        </div>

        <Select name="role" label="الدور" defaultValue={params.role ?? ""}>
          <option value="">كل الأدوار</option>
          <option value={ROLES.ADMIN}>{getRoleLabel(ROLES.ADMIN)}</option>
          <option value={ROLES.ADMIN_ASSISTANT}>{getRoleLabel(ROLES.ADMIN_ASSISTANT)}</option>
          <option value={ROLES.SALES_REPRESENTATIVE}>{getRoleLabel(ROLES.SALES_REPRESENTATIVE)}</option>
          <option value={ROLES.WHOLESALE_MERCHANT}>{getRoleLabel(ROLES.WHOLESALE_MERCHANT)}</option>
          <option value={SUPER_WHOLESALE_OPTION}>{getRoleLabel(SUPER_WHOLESALE_OPTION)}</option>
          <option value={ROLES.RETAIL_CUSTOMER}>{getRoleLabel(ROLES.RETAIL_CUSTOMER)}</option>
        </Select>

        <Select name="regMethod" label="طريقة التسجيل" defaultValue={params.regMethod ?? ""}>
          <option value="">الكل</option>
          <option value={REGISTRATION_METHODS.GOOGLE}>{getRegistrationMethodLabel(REGISTRATION_METHODS.GOOGLE)}</option>
          <option value={REGISTRATION_METHODS.EMAIL_PASSWORD}>
            {getRegistrationMethodLabel(REGISTRATION_METHODS.EMAIL_PASSWORD)}
          </option>
        </Select>

        <Select name="accountStatus" label="دخول الحساب" defaultValue={params.accountStatus ?? ""}>
          <option value="">الكل</option>
          <option value="active">مسموح</option>
          <option value="inactive">موقوف</option>
        </Select>

        <Select name="merchantStatus" label="اعتماد التاجر" defaultValue={params.merchantStatus ?? ""}>
          <option value="">الكل</option>
          <option value={MERCHANT_STATUSES.PENDING}>{getMerchantStatusLabel(MERCHANT_STATUSES.PENDING)}</option>
          <option value={MERCHANT_STATUSES.APPROVED}>{getMerchantStatusLabel(MERCHANT_STATUSES.APPROVED)}</option>
          <option value={MERCHANT_STATUSES.REJECTED}>{getMerchantStatusLabel(MERCHANT_STATUSES.REJECTED)}</option>
          <option value={MERCHANT_STATUSES.SUSPENDED}>{getMerchantStatusLabel(MERCHANT_STATUSES.SUSPENDED)}</option>
        </Select>

        <Select name="sort" label="الترتيب" defaultValue={sortKey}>
          {Object.entries(SORT_OPTIONS).map(([key, option]) => (
            <option key={key} value={key}>
              {option.label}
            </option>
          ))}
        </Select>

        <div className="flex items-end xl:col-span-2">
          <Button type="submit">تصفية</Button>
          <Link href="/admin/users" className="ms-4 py-2 text-sm font-bold text-cyan-800">مسح الفلاتر</Link>
        </div>
      </form>}

      {reviewing ? <section className="grid gap-4 xl:grid-cols-2">
        {!users.length && <p className="rounded-xl border bg-white p-6">لا توجد طلبات معلّقة.</p>}
        {users.map(user => <article key={user.id} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <a className="text-lg font-extrabold text-cyan-900 hover:underline" href={"/admin/users/" + user.id}>{user.merchantProfile?.businessName || user.name} ←</a>
            <Badge variant="warning">قيد المراجعة</Badge>
          </div>
          <div className="break-words text-sm leading-7 text-slate-600">
            <strong>{user.name}</strong> · <bdi>{user.phone || "—"}</bdi>
            <div className="break-all"><bdi>{user.email}</bdi></div>
          </div>
          {user.isActive && user.role === ROLES.WHOLESALE_MERCHANT
            ? <RoleChangeForm reviewOnly pendingApproval name={user.name} userId={user.id} currentRole={ROLES.WHOLESALE_MERCHANT} canUpgrade={false} missingProfile={false}/>
            : <p className="text-sm text-amber-800">راجع تفعيل الحساب ودور المستخدم أولًا.</p>}
        </article>)}
      </section> : <AdminTable>
        <AdminTableHead>
          <th className="px-4 py-3 text-start">المستخدم</th>
          <th className="px-4 py-3 text-start">التواصل والتسجيل</th>
          <th className="px-4 py-3 text-start">الدور</th>
          <th className="px-4 py-3 text-start">اعتماد التاجر</th>
          <th className="px-4 py-3 text-start">دخول الحساب</th>
          <th className="px-4 py-3 text-start">تاريخ التسجيل</th>
          <th className="px-4 py-3 text-start">آخر تسجيل دخول</th>
          <th className="px-4 py-3 text-start">الطلبات</th>
          <th className="px-4 py-3 text-start">إجمالي الإنفاق</th>
          <th className="px-4 py-3 text-start"></th>
        </AdminTableHead>
        <AdminTableBody>
          {users.map((user) => {
            const registrationMethod = getRegistrationMethod(user.passwordHash);
            const aggregate = aggregateByUserId.get(user.id) ?? { count: 0, totalCents: 0 };
            return (
              <tr key={user.id}>
                <td className="px-4 py-3">
                  <a href={"/admin/users/" + user.id} className="flex items-center gap-2 whitespace-nowrap font-bold text-cyan-900 hover:underline">
                    <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />{user.name}
                  </a>
                </td>
                <td className="px-4 py-3 text-xs leading-6 text-slate-600">
                  <bdi>{user.email}</bdi>
                  <p><bdi>{user.phone ?? "—"}</bdi> · {getRegistrationMethodLabel(registrationMethod)}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Badge variant={getRoleBadgeVariant(userRoleOption(user.role, user.merchantProfile))}>{getRoleLabel(userRoleOption(user.role, user.merchantProfile))}</Badge>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {user.role === ROLES.WHOLESALE_MERCHANT && user.merchantProfile ? (
                    <Badge variant={getMerchantStatusBadgeVariant(user.merchantProfile.status)}>
                      {getMerchantStatusLabel(user.merchantProfile.status)}
                    </Badge>
                  ) : (
                    <span className="text-neutral-bg/40">—</span>
                  )}
                  <p className="mt-1 text-xs text-slate-600">{merchantPricingLabel(user)}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Badge variant={user.isActive ? "success" : "neutral"}>{user.isActive ? "الدخول متاح" : "الدخول موقوف"}</Badge>
                </td>
                <td className="px-4 py-3 text-neutral-bg/70">{new Date(user.createdAt).toLocaleDateString("ar")}</td>
                <td className="px-4 py-3 text-neutral-bg/70">
                  {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleDateString("ar") : "لم يسجل الدخول بعد"}
                </td>
                <td className="px-4 py-3 text-neutral-bg/70">{aggregate.count}</td>
                <td className="px-4 py-3 text-neutral-bg/70">{formatCurrencyFromCents(aggregate.totalCents)}</td>
                <td className="px-4 py-3">
                  <a href={`/admin/users/${user.id}`} className="text-sm font-bold text-cyan-800 hover:underline">
                    التفاصيل
                  </a>
                </td>
              </tr>
            );
          })}
          {users.length === 0 && <AdminEmptyRow colSpan={10} message="لا يوجد مستخدمون مطابقون" />}
        </AdminTableBody>
      </AdminTable>}

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 text-sm text-neutral-bg/70">
          <span>
            صفحة {page} من {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link href={buildUrl({ page: String(page - 1) })}>
                <Button variant="outline" size="sm" type="button">
                  السابق
                </Button>
              </Link>
            )}
            {page < totalPages && (
              <Link href={buildUrl({ page: String(page + 1) })}>
                <Button variant="outline" size="sm" type="button">
                  التالي
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
