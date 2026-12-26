import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/ui";
import { AvailabilityList } from "@/features/board/availability";
import { RANK } from "@/lib/labels";
import { requireBranch } from "@/lib/session";
import { getStaffMenu } from "@/lib/staff-menu";

export const metadata: Metadata = { title: "التوفر" };

export default async function AvailabilityPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch, restaurant, role } = await requireBranch((await params).branch, "kitchen");
  const { menu, overrides } = await getStaffMenu(restaurant, branch);
  const by = new Map(overrides.map((o) => [o.item_id, o]));
  const rows = menu.categories.flatMap((c) => c.items.map((i) => {
    const o = by.get(i.id);
    return { id: i.id, name: i.name, category: c.name, price: i.price, override: o?.price_override ?? null, available: o?.available ?? true, until: o?.unavailable_until ?? null };
  }));
  return (
    <>
      <PageHead title="التوفر" note={`${branch.name}. أوقف صنفًا نفد، ويختفي زر إضافته عند الزبائن خلال دقيقة.`} />
      {rows.length ? <AvailabilityList branchId={branch.id} currency={restaurant.currency} rows={rows} canPrice={RANK[role] >= 3} /> : <Empty title="لا أصناف في القائمة بعد" />}
    </>
  );
}
