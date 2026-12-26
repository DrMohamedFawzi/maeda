import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "تواصل" };

export default function ContactPage() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 pt-10 sm:px-8">
      <h1 className="text-title">تواصل معنا</h1>
      <p className="mt-3 max-w-[60ch] text-lg text-ink-soft">سؤال عن طلب معيّن؟ رقم المطعم في صفحة تتبع الطلب، وهو الأسرع. أما أسئلة أصحاب المطاعم ومشكلات النظام فراسلنا بها.</p>
      {email ? <ButtonLink href={`mailto:${email}`} className="mt-6"><span className="ltr">{email}</span></ButtonLink> : <p className="mt-6">بريد التواصل يُضاف قبل الإطلاق.</p>}
    </main>
  );
}
