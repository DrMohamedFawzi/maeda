import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-[76rem] flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 sm:px-8">
        <Link href="/" className="me-auto text-2xl font-bold text-brand">مائدة</Link>
        <nav aria-label="الرئيسية" className="flex items-center gap-5 text-[0.9375rem]"><Link className="hidden min-h-11 items-center hover:text-brand sm:flex" href="/pricing">الخطط</Link><Link className="hidden min-h-11 items-center hover:text-brand sm:flex" href="/contact">تواصل</Link><Link className="flex min-h-11 items-center hover:text-brand" href="/auth/login">دخول</Link><ButtonLink href="/auth/register">أنشئ مطعمك</ButtonLink></nav>
      </header>
      {children}
      <footer className="mt-24 border-t border-line"><div className="mx-auto flex max-w-[76rem] flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-[0.9375rem] text-ink-soft sm:px-8"><span className="me-auto">مائدة © 2026</span><Link href="/pricing">الخطط</Link><Link href="/contact">تواصل</Link><Link href="/legal/terms">الشروط</Link><Link href="/legal/privacy">الخصوصية</Link></div></footer>
    </>
  );
}
