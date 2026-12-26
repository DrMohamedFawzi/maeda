import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "غير مسموح", robots: { index: false } };
// بلا تخزين: nonce سياسة الأمان يتغير مع كل طلب
export const dynamic = "force-dynamic";

export default function ForbiddenPage() {
  return <main id="main" className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="text-title">هذه الصفحة ليست ضمن صلاحياتك</h1><p className="mb-6 mt-2 text-ink-soft">إن كنت تحتاجها في عملك، فاطلب من مالك المطعم تعديل دورك.</p><ButtonLink href="/dashboard">العودة إلى لوحة التشغيل</ButtonLink></main>;
}
