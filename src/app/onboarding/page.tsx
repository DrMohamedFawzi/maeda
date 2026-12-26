import type { Metadata } from "next";
import { Button } from "@/components/ui";
import { Onboarding } from "@/features/admin/onboarding";
import { signOut } from "@/features/auth/actions";
import { appUrl } from "@/lib/env";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "إعداد المطعم" };

export default async function OnboardingPage() {
  await requireUser("/onboarding");
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex items-start justify-between gap-4"><div><h1 className="text-title">إعداد مطعمك</h1><p className="mt-1 text-ink-soft">بعدها تعدّل القائمة، وتنشرها، وتطبع رموز الطاولات. إن كنت موظفًا فاطلب من المدير رابط دعوة بدل هذه الصفحة.</p></div><form action={signOut}><Button type="submit" variant="ghost">خروج</Button></form></div>
      <div className="mt-8"><Onboarding host={new URL(appUrl()).host} /></div>
    </main>
  );
}
