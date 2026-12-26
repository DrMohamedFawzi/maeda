import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "الخطط", description: "مائدة بلا عمولة على الطلب. الاستخدام مجاني خلال الفترة التجريبية." };

export default function PricingPage() {
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 pt-10 sm:px-8">
      <h1 className="text-title">مجاني خلال الفترة التجريبية</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-ink-soft">كل المزايا مفتوحة الآن دون بطاقة دفع. سنعلن أسعار الاشتراك الشهري قبل بدء تطبيقها، ولن نأخذ عمولة على الطلبات.</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">{["قائمة رقمية ورموز QR للطاولات", "طلبات الطاولة والاستلام دون حد", "شاشة مطبخ وشاشة كاشير", "فروع وموظفون بأدوار", "تقارير المبيعات والأصناف وساعات الذروة"].map((x) => <li key={x} className="py-3">{x}</li>)}</ul>
      <ButtonLink href="/auth/register" className="mt-8">أنشئ مطعمك</ButtonLink>
    </main>
  );
}
