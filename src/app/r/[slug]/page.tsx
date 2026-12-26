import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MenuView } from "@/features/menu/menu-view";
import { appUrl, imageUrl } from "@/lib/env";
import { getMenu } from "@/lib/menu";
import { CURRENCIES } from "@/lib/money";
import type { Day, PublicMenu } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 3600;
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const menu = await getMenu((await params).slug);
  if (!menu) return { title: "المطعم غير موجود" };
  const sections = menu.categories.slice(0, 3).map((c) => c.name).join("، ");
  return {
    title: `قائمة ${menu.name}${menu.city ? ` في ${menu.city}` : ""}`,
    description: menu.description || `تصفح قائمة ${menu.name} واطلب مباشرة${sections ? `: ${sections}` : ""}.`,
    alternates: { canonical: `/r/${menu.slug}` },
    robots: menu.is_indexable ? undefined : { index: false },
    openGraph: { title: menu.name, images: menu.logo_path ? [imageUrl(menu.logo_path)] : undefined },
  };
}

const SCHEMA_DAY: Record<Day, string> = { sun: "Sunday", mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday" };
function schema(menu: PublicMenu) {
  const branch = menu.branches[0]!;
  const decimals = CURRENCIES[menu.currency]?.decimals ?? 2;
  return {
    "@context": "https://schema.org", "@type": "Restaurant", name: menu.name, url: `${appUrl()}/r/${menu.slug}`,
    telephone: branch.phone || undefined, image: menu.logo_path ? imageUrl(menu.logo_path) : undefined,
    address: { "@type": "PostalAddress", streetAddress: branch.address, addressLocality: menu.city },
    openingHoursSpecification: Object.entries(branch.opening_hours).flatMap(([day, periods]) =>
      periods.map((p) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAY[day as Day], opens: p.open, closes: p.close }))),
    hasMenu: {
      "@type": "Menu",
      hasMenuSection: menu.categories.map((c) => ({
        "@type": "MenuSection", name: c.name,
        hasMenuItem: c.items.map((i) => ({
          "@type": "MenuItem", name: i.name, description: i.description || undefined,
          offers: { "@type": "Offer", price: (i.price / 10 ** decimals).toFixed(decimals), priceCurrency: menu.currency },
        })),
      })),
    },
  };
}

export default async function MenuPage({ params }: Props) {
  const menu = await getMenu((await params).slug);
  if (!menu?.branches.length) notFound();
  return (
    <>
      {/* النصوص من إدخال المطعم: تهريب < يمنع إغلاق وسم script */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema(menu)).replace(/</g, "\\u003c") }} />
      <MenuView menu={menu} />
    </>
  );
}
