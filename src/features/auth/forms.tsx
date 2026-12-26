"use client";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { useSubmit } from "@/hooks/use-submit";
import { acceptInvite, googleUrl, requestReset, resetPassword, signIn, signUp } from "./actions";

const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)); };
const query = (next: string) => (next === "/dashboard" ? "" : `?next=${encodeURIComponent(next)}`);
const Mail = (p: { error?: string; defaultValue?: string }) => <Input id="email" label="البريد الإلكتروني" type="email" autoComplete="email" dir="ltr" className="text-right" {...p} />;

function Google({ next }: { next: string }) {
  const { busy, submit } = useSubmit();
  if (process.env.NEXT_PUBLIC_GOOGLE_LOGIN !== "true") return null;
  return <Button variant="outline" busy={busy} className="w-full" onClick={() => submit(() => googleUrl(next), (url) => location.assign(url))}>الدخول بحساب Google</Button>;
}
export const AuthFrame = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <main id="main" className="mx-auto w-full max-w-md px-5 py-12 sm:py-20">
    <Link href="/" className="text-xl font-bold text-brand">مائدة</Link>
    <h1 className="mt-8 text-title">{title}</h1>
    {note && <p className="mt-1 text-ink-soft">{note}</p>}
    <div className="mt-6 grid gap-4">{children}</div>
  </main>
);

export function LoginForm({ next, failed }: { next: string; failed: boolean }) {
  const { busy, fields, submit } = useSubmit();
  return (
    <AuthFrame title="الدخول" note="لأصحاب المطاعم والموظفين.">
      {failed && <Alert>الرابط منتهٍ أو استُخدم من قبل. ادخل بكلمة المرور أو اطلب رابطًا جديدًا.</Alert>}
      <form onSubmit={(e) => { const v = values(e); submit(() => signIn(v, next)); }} noValidate className="grid gap-4">
        <Mail error={fields.email} />
        <Input id="password" label="كلمة المرور" type="password" autoComplete="current-password" dir="ltr" error={fields.password} />
        <Button type="submit" busy={busy}>دخول</Button>
      </form>
      <Google next={next} />
      <p className="flex flex-wrap justify-between gap-2 text-[0.9375rem]"><Link className="text-brand underline" href={`/auth/register${query(next)}`}>إنشاء حساب</Link><Link className="text-ink-soft underline" href="/auth/forgot-password">نسيت كلمة المرور</Link></p>
    </AuthFrame>
  );
}

export function RegisterForm({ next, email }: { next: string; email?: string }) {
  const { busy, fields, submit } = useSubmit();
  const [sent, setSent] = useState(false);
  if (sent) return <AuthFrame title="افحص بريدك"><p>أرسلنا رابط تأكيد إلى بريدك. افتحه من هذا الجهاز لتكمل. إن لم يصل خلال دقائق فراجع الرسائل غير المرغوبة.</p></AuthFrame>;
  return (
    <AuthFrame title="حساب جديد">
      <form onSubmit={(e) => { const v = values(e); submit(() => signUp(v, next), () => setSent(true)); }} noValidate className="grid gap-4">
        <Input id="full_name" label="الاسم الكامل" autoComplete="name" maxLength={80} error={fields.full_name} />
        <Mail error={fields.email} defaultValue={email} />
        <Input id="password" label="كلمة المرور" type="password" autoComplete="new-password" dir="ltr" hint="10 أحرف على الأقل" error={fields.password} />
        <Button type="submit" busy={busy}>إنشاء الحساب</Button>
      </form>
      <Google next={next} />
      <p className="text-sm text-ink-soft">بإنشاء الحساب توافق على <Link className="underline" href="/legal/terms">الشروط</Link> و<Link className="underline" href="/legal/privacy">سياسة الخصوصية</Link>.</p>
      <p className="text-[0.9375rem]">لديك حساب؟ <Link className="text-brand underline" href={`/auth/login${query(next)}`}>ادخل</Link></p>
    </AuthFrame>
  );
}

export function ForgotForm() {
  const { busy, fields, submit } = useSubmit();
  const [sent, setSent] = useState(false);
  return (
    <AuthFrame title="استعادة كلمة المرور">
      {sent ? <Alert tone="ok">إن كان البريد مسجلًا فستصلك رسالة خلال دقائق، ورابطها صالح لساعة.</Alert> : (
        <form onSubmit={(e) => { const v = values(e); submit(() => requestReset(v), () => setSent(true)); }} noValidate className="grid gap-4"><Mail error={fields.email} /><Button type="submit" busy={busy}>أرسل رابط الاستعادة</Button></form>
      )}
      <Link className="text-brand underline" href="/auth/login">العودة للدخول</Link>
    </AuthFrame>
  );
}

export function ResetForm() {
  const { busy, fields, submit } = useSubmit();
  return (
    <AuthFrame title="كلمة مرور جديدة" note="بعد الحفظ تُغلق جلساتك على الأجهزة الأخرى.">
      <form onSubmit={(e) => { const v = values(e); submit(() => resetPassword(v)); }} noValidate className="grid gap-4">
        <Input id="password" label="كلمة المرور الجديدة" type="password" autoComplete="new-password" dir="ltr" hint="10 أحرف على الأقل" error={fields.password} />
        <Button type="submit" busy={busy}>حفظ</Button>
      </form>
    </AuthFrame>
  );
}

export function AcceptInvite({ token }: { token: string }) {
  const { busy, submit } = useSubmit();
  return <Button busy={busy} onClick={() => submit(() => acceptInvite(token))}>قبول الدعوة</Button>;
}
