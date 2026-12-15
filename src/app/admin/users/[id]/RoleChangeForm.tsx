"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { reviewMerchant } from "../review";
import { changeUserRole, type UserActionState } from "../actions";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ROLES } from "@/lib/constants";
import { getRoleLabel, SUPER_WHOLESALE_OPTION } from "@/lib/user-labels";

const initialState: UserActionState = {};

const ROLE_OPTIONS = [ROLES.ADMIN, ROLES.ADMIN_ASSISTANT, ROLES.SALES_REPRESENTATIVE, ROLES.WHOLESALE_MERCHANT, SUPER_WHOLESALE_OPTION, ROLES.RETAIL_CUSTOMER];

interface RoleChangeFormProps {
  userId: string;
  currentRole: string;
  pendingApproval?: boolean;
  reviewOnly?: boolean;
  name: string;
  canUpgrade: boolean;
  missingProfile: boolean;
}

/** Role select + explicit confirmation before anything is submitted — the
 * select alone never changes anything; only confirming the dialog submits
 * the bound server action. Server-side safety rules (last-admin,
 * self-demotion) are enforced again in changeUserRole regardless of what
 * this form allows the admin to select. */
export function RoleChangeForm({ userId, currentRole, canUpgrade, missingProfile, pendingApproval, reviewOnly, name }: RoleChangeFormProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState(currentRole);
  const reviewing = pendingApproval && (selectedRole === ROLES.WHOLESALE_MERCHANT || selectedRole === SUPER_WHOLESALE_OPTION || selectedRole === "REJECT");
  const action = (reviewing ? reviewMerchant : changeUserRole).bind(null, userId, selectedRole);
  const label = selectedRole === "REJECT" ? "رفض الطلب" : reviewing ? "اعتماد " + getRoleLabel(selectedRole) : "حفظ الدور";
  const [state, formAction, isPending] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  // Re-fetch server-rendered data (role badge, audit log, etc.) the moment
  // the action succeeds — router.refresh() re-runs the page's Server
  // Components without a full reload, so the success message below (client
  // state, untouched by refresh) stays visible. Never fires on error: state
  // is a fresh object per action call, so this only re-runs on a genuine
  // new success, not a stale re-render of the same state.
  useEffect(() => {
    if (state.success) {
      window.dispatchEvent(new Event("merchant-reviewed"));
      router.refresh();
    }
  }, [state, router]);

  const needsApproval = !reviewing && selectedRole === SUPER_WHOLESALE_OPTION && !canUpgrade && selectedRole !== currentRole;
  const createsProfile = selectedRole === ROLES.WHOLESALE_MERCHANT && missingProfile;
  const hasChanged = reviewing || selectedRole !== currentRole || createsProfile;
  const touchesAdmin = selectedRole === ROLES.ADMIN || currentRole === ROLES.ADMIN;

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div className="flex-1">
          <Select disabled={isPending} label={pendingApproval ? "اعتماد التاجر وفئة الأسعار" : "الدور"} value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)}>
            {ROLE_OPTIONS.filter(role => !reviewOnly || role === ROLES.WHOLESALE_MERCHANT || role === SUPER_WHOLESALE_OPTION).map((role) => (
              <option key={role} value={role}>
                {getRoleLabel(role)}
              </option>
            ))}
            {pendingApproval && <option value="REJECT">رفض الطلب</option>}
          </Select>
        </div>

        <ConfirmDialog
          title={reviewing ? label : "تأكيد تغيير الدور"}
          description={reviewing ? <p>هل تؤكد إجراء «{label}» لحساب <strong>{name}</strong>؟</p> :
            <>
              سيتم تغيير دور هذا المستخدم من <strong>{getRoleLabel(currentRole)}</strong> إلى{" "}
              <strong>{getRoleLabel(selectedRole)}</strong>. هل تريد المتابعة؟
            </>
          }
          confirmLabel={reviewing ? "تأكيد القرار" : "تأكيد التغيير"}
          variant={touchesAdmin || selectedRole === "REJECT" ? "danger" : "default"}
          onConfirm={() => formRef.current?.requestSubmit()}
          trigger={(open) => (
            <Button type="button" className="h-auto min-h-11 py-2" disabled={!hasChanged || isPending || needsApproval} onClick={open}>
              {isPending && <Spinner />}
              {isPending ? "جارٍ الحفظ..." : label}
            </Button>
          )}
        />
      </div>

      {createsProfile && <p className="text-sm text-slate-700">سيُنشأ ملف تاجر قيد المراجعة باسم المستخدم. اعتمده من هنا لتفعيل أسعار الجملة.</p>}
      {needsApproval && <p className="text-sm text-amber-900">للتفعيل، يجب أن يكون الحساب مفعّلًا والتاجر معتمدًا. اختر تاجر جملة أولًا إذا لم يكن لديه ملف تاجر.</p>}
      {state.error && (
        <p className="text-xs text-rose-600" role="alert">
          {state.error}
        </p>
      )}
      {state.success && <p className="text-xs text-emerald-600">{state.success}</p>}
    </form>
  );
}
