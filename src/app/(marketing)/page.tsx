import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { Commission } from "@/features/marketing/commission";

const MOMENTS = [
  ["19:42", "الزبون", "يمسح رمز الطاولة 5، فتفتح القائمة في المتصفح. لا تطبيق ولا حساب."],
  ["19:44", "الزبون", "يختار برجرين وبطاطا، ويكتب «بدون بصل» على أحدهما، ويرسل."],
  ["19:44", "الكاشير", "يسمع التنبيه ويقبل الطلب 117."],
  ["19:45", "المطبخ", "يرى البطاقة والملاحظة بالخط الكبير، ويبدأ المؤقت."],
  ["19:57", "الزبون", "تتغير شاشة جواله إلى «جاهز» دون أن يسأل أحدًا."],
] as const;
const FAQ = [
  ["ما الأجهزة التي أحتاجها؟", "أي جهاز لوحي أو حاسوب فيه متصفح حديث للكاشير، وآخر للمطبخ. لا حاجة لأجهزة خاصة."],
  ["كيف يدفع الزبون؟", "نقدًا أو بالشبكة عند الكاشير أو عند الاستلام، ويسجل الموظف الدفع على الطلب. الدفع الإلكتروني قيد الإعداد."],
  ["ماذا لو انقطع الإنترنت؟", "تظهر على شاشة المطبخ لوحة حمراء، ثم تُجلب كل الطلبات عند عودة الاتصال. الطلبات الجديدة لا تصل أثناء الانقطاع."],
  ["صنف نفد في وقت الذروة، ماذا أفعل؟", "يوقفه المطبخ من شاشته لساعة أو لبقية اليوم، ويعود وحده بعدها."],
  ["هل يرى المطبخ أرقام الزبائن؟", "لا. المطبخ يرى الأصناف والملاحظات ورقم الطاولة فقط."],
] as const;

export default function HomePage() {
  return (
    <main id="main" className="mx-auto max-w-[76rem] px-5 sm:px-8">
      <section className="grid items-end gap-x-16 gap-y-12 pb-20 pt-10 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
        <div>
          <h1 className="text-[length:var(--text-display)] font-bold leading-[1.2]">من القائمة إلى المطبخ بلمسة واحدة</h1>
          <p className="mt-5 max-w-[34rem] text-lg text-ink-soft">زبونك يمسح رمز الطاولة ويطلب من جواله. الطلب يظهر أمام الطبّاخ مكتوبًا بوضوح، ومعه الملاحظات، دون ورق ودون عمولة.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4"><ButtonLink href="/auth/register" className="min-h-12 px-6 text-base">أنشئ مطعمك مجانًا</ButtonLink><a href="#service" className="inline-flex min-h-11 items-center gap-2 font-medium hover:text-brand">تابع طلبًا من أوله لآخره <ArrowLeft size={18} aria-hidden /></a></div>
        </div>
        <Handoff />
      </section>

      <section id="service" className="scroll-mt-6 border-t-2 border-coal pt-10">
        <h2 className="text-title">الطلب 117، من المسح إلى التقديم</h2>
        <ol className="mt-8">{MOMENTS.map(([time, who, what], i) => <li key={i} className="grid grid-cols-[4.5rem_1fr] gap-x-4 border-b border-line py-4 sm:grid-cols-[6rem_8rem_1fr]"><time className="ltr text-end text-xl font-semibold text-brand sm:text-2xl">{time}</time><span className="font-semibold sm:pt-1">{who}</span><span className="col-start-2 max-w-[46ch] text-ink-soft sm:col-start-3 sm:row-start-1 sm:pt-1">{what}</span></li>)}</ol>
      </section>

      <section className="pt-24"><h2 className="max-w-[24ch] text-title">كم تأخذ منك تطبيقات التوصيل؟</h2><p className="mb-10 mt-2 text-ink-soft">حرّك الأرقام لتطابق مطعمك.</p><Commission /></section>

      <section className="-mx-5 mt-24 bg-coal px-5 py-14 text-white sm:-mx-8 sm:px-8 lg:mx-0 lg:rounded-lg lg:px-14">
        <h2 className="text-title">كل موظف يرى ما يخصه</h2>
        <dl className="mt-8 grid gap-x-14 md:grid-cols-2">{[
          ["المطبخ", "البطاقات والمؤقت وإيقاف صنف نفد. لا مبالغ ولا هواتف."], ["الكاشير", "قبول الطلبات وتسجيل الدفع والتسليم، وطلب يدوي لمن يطلب شفهيًا."],
          ["المدير", "القائمة والأسعار والطاولات والموظفون وتقارير فرعه."], ["المالك", "كل الفروع والضريبة، وسجل يبيّن من ألغى طلبًا أو غيّر سعرًا."],
        ].map(([k, v]) => <div key={k} className="border-t border-coal-line py-5"><dt className="text-xl font-semibold">{k}</dt><dd className="mt-1 text-white/80">{v}</dd></div>)}</dl>
      </section>

      <section className="grid gap-x-16 gap-y-6 pt-24 lg:grid-cols-[1fr_1.8fr]"><h2 className="text-title">أسئلة أصحاب المطاعم</h2><div className="border-t border-ink">{FAQ.map(([q, a]) => <details key={q} className="group border-b border-line"><summary className="flex min-h-14 items-center justify-between gap-4 py-3 text-lg font-medium [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-2xl font-normal text-brand transition-transform group-open:rotate-45">+</span></summary><p className="max-w-[60ch] pb-5 text-ink-soft">{a}</p></details>)}</div></section>
    </main>
  );
}

/** الطلب نفسه في مكانين: جوال الزبون وبطاقة المطبخ. */
function Handoff() {
  return (
    <figure aria-label="الطلب 117 كما يراه الزبون وكما يراه المطبخ" className="grid grid-cols-[1fr_1.1fr] items-start text-[0.8125rem] sm:text-[0.9375rem]">
      <div className="rounded-lg border border-line bg-surface p-4 pb-6">
        <p className="font-semibold">طاولة 5</p>
        <ul className="mt-2 divide-y divide-line"><li className="py-2">برجر لحم كلاسيك<span className="block text-ink-soft">كبير، بدون بصل</span></li><li className="py-2">برجر لحم كلاسيك<span className="block text-ink-soft">عادي</span></li><li className="py-2">بطاطا مقلية</li></ul>
        <p className="mt-3 rounded-sm bg-brand py-2.5 text-center font-medium text-white">أرسل الطلب</p>
      </div>
      <div className="-ms-3 mt-14 rounded-md border-t-8 border-t-[#4ade80] bg-coal p-4 text-white shadow-xl sm:-ms-5">
        <div className="flex items-start justify-between"><p className="text-3xl font-bold leading-none">117</p><p className="ltr text-xl font-semibold leading-none">1:08</p></div>
        <p className="mt-1">طاولة 5</p>
        <ul className="mt-3 grid gap-2 border-t border-coal-line pt-3 text-[0.9375rem] sm:text-lg"><li><strong>1×</strong> برجر لحم كلاسيك<span className="block text-sm text-white/80">كبير</span><span className="block font-medium text-amber">بدون بصل</span></li><li><strong>1×</strong> برجر لحم كلاسيك<span className="block text-sm text-white/80">عادي</span></li><li><strong>1×</strong> بطاطا مقلية</li></ul>
        <p className="mt-4 rounded-sm bg-white py-2.5 text-center font-semibold text-ink">بدء التحضير</p>
      </div>
    </figure>
  );
}
