"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerCustomer, type RegisterCustomerState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

const initialState: RegisterCustomerState = {};

export default function RegisterPage() {
  const [state, formAction, isPending] = useActionState(registerCustomer, initialState);

  return (
    <div className="account-entry">
      <Link href="/" dir="ltr" className="font-sans text-2xl font-bold text-white"><i className="text-4xl font-black text-cyan-300">Ovi</i> Mobile</Link>
      <Card className="w-full max-w-md">
        <CardHeader className="flex-col items-start justify-center gap-1">
          <CardTitle className="text-2xl font-extrabold">إنشاء حساب عميل</CardTitle>
          <p className="text-sm text-neutral-bg/60">سجّل للتسوق بالتجزئة</p>
        </CardHeader>

        <CardContent>
          <form action={formAction} className="flex flex-col gap-4">
            <Input name="name" label="الاسم الكامل" required error={state.fieldErrors?.name} />
            <Input
              name="email"
              type="email"
              label="البريد الإلكتروني"
              required
              autoComplete="email"
              error={state.fieldErrors?.email}
            />
            <Input name="phone" type="tel" label="رقم الهاتف (اختياري)" error={state.fieldErrors?.phone} />
            <Input
              name="password"
              type="password"
              label="كلمة المرور"
              required
              autoComplete="new-password"
              error={state.fieldErrors?.password}
            />
            <Input
              name="confirmPassword"
              type="password"
              label="تأكيد كلمة المرور"
              required
              autoComplete="new-password"
              error={state.fieldErrors?.confirmPassword}
            />

            {state.error && (
              <p className="text-sm text-rose-600" role="alert">
                {state.error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending && <Spinner />}
              {isPending ? "جارٍ الإنشاء..." : "إنشاء حساب"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-neutral-bg/60">
            لديك حساب بالفعل؟{" "}
            <Link href="/login" className="font-bold text-cyan-800 hover:underline">
              تسجيل الدخول
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
