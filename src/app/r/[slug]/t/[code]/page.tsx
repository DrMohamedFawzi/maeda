import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { MenuView } from "@/features/menu/menu-view";
import { getMenu } from "@/lib/menu";
import { publicClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string; code: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: (await getMenu(slug))?.name ?? "القائمة", robots: { index: false }, alternates: { canonical: `/r/${slug}` } };
}

export default async function TablePage({ params }: Props) {
  const { slug, code } = await params;
  const [menu, table] = await Promise.all([getMenu(slug), publicClient().rpc("resolve_table", { p_slug: slug, p_code: code })]);
  if (!menu?.branches.length) notFound();
  if (table.error) throw new Error("resolve_table", { cause: table.error });
  const found = table.data as { branch_id: string; label: string; code: string } | null;
  if (!found) {
    return (
      <main id="main" className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-title">رمز الطاولة لم يعد صالحًا</h1>
        <p className="mb-6 mt-2 text-ink-soft">ربما بدّل المطعم الرمز. اطلب من الموظف الرمز الجديد، أو تصفّح القائمة واطلب للاستلام.</p>
        <ButtonLink href={`/r/${slug}`}>افتح قائمة {menu.name}</ButtonLink>
      </main>
    );
  }
  return <MenuView menu={menu} table={{ code: found.code, label: found.label, branchId: found.branch_id }} />;
}
