import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-title">الصفحة غير موجودة</h1>
      <p className="mb-6 mt-2 text-ink-soft">ربما تغيّر الرابط أو حُذفت الصفحة. إن كنت في مطعم، امسح رمز الطاولة من جديد.</p>
      <ButtonLink href="/">الصفحة الرئيسية</ButtonLink>
    </main>
  );
}
