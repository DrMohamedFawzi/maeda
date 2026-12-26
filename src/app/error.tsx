"use client";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-title">حدث خطأ غير متوقع</h1>
      <p className="mb-6 mt-2 text-ink-soft">حاول مرة أخرى. إن تكرر، أرسل لنا هذا الرقم: <span className="ltr">{error.digest ?? "لا يوجد"}</span></p>
      <Button onClick={reset}>إعادة المحاولة</Button>
    </main>
  );
}
