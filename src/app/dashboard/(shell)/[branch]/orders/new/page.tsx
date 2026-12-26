import type { Metadata } from "next";
import { ButtonLink, Empty, PageHead } from "@/components/ui";
import { ManualOrder } from "@/features/board/manual-order";
import { requireBranch } from "@/lib/session";
import { getStaffMenu } from "@/lib/staff-menu";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "طلب جديد" };

export default async function NewOrderPage({ params }: { params: Promise<{ branch: string }> }) {
  const { branch, restaurant } = await requireBranch((await params).branch, "staff");
  const db = await userClient();
  const [staffMenu, tables] = await Promise.all([
    getStaffMenu(restaurant, branch),
    db.from("tables").select("id,label").eq("branch_id", branch.id).eq("is_active", true).order("created_at"),
  ]);
  const has = staffMenu.menu.categories.some((c) => c.items.length);
  return (
    <>
      <PageHead title="طلب جديد" note={`${branch.name}. يدخل المطبخ مباشرة دون انتظار قبول.`} />
      {has ? <ManualOrder menu={staffMenu.menu} branch={staffMenu.branch} unavailable={staffMenu.unavailable} tables={branch.allow_dine_in ? tables.data ?? [] : []} />
        : <Empty title="لا أصناف في القائمة بعد"><ButtonLink href="/dashboard/menu">بناء القائمة</ButtonLink></Empty>}
    </>
  );
}
