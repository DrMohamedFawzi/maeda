import type { ReactNode } from "react";
export default function LegalLayout({ children }: { children: ReactNode }) {
  return <main id="main" className="mx-auto max-w-[44rem] px-5 pt-10 sm:px-8 [&_h1]:text-title [&_h2]:mt-8 [&_h2]:text-xl [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:ps-6">{children}</main>;
}
