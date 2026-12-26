import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { appUrl } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "مائدة: قائمة رقمية وطلب من الطاولة", template: "%s | مائدة" },
  description: "الزبون يمسح رمز الطاولة ويطلب من جواله، والطلب يظهر في المطبخ خلال ثانيتين. بلا تطبيق وبلا عمولة على الطلب.",
  openGraph: { locale: "ar_AR", siteName: "مائدة", type: "website" },
};
export const viewport: Viewport = { themeColor: "#fffbf5" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <a href="#main" className="sr-only z-50 rounded-sm bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4">تخطَّ إلى المحتوى</a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
