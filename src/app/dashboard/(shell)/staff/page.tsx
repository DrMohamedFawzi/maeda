import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { Team, type Member } from "@/features/admin/team";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الموظفون" };

export default async function StaffPage() {
  const { restaurant, role, branch_id, branches } = await requireRestaurant("manager");
  const db = await userClient();
  const [members, invites] = await Promise.all([
    db.rpc("list_members", { p_restaurant: restaurant.id }),
    db.from("invitations").select("id,email,role,expires_at").eq("restaurant_id", restaurant.id).eq("status", "pending").order("created_at", { ascending: false }),
  ]);
  if (members.error || invites.error) throw new Error("staff", { cause: members.error ?? invites.error });
  const now = new Date();
  return (
    <>
      <PageHead title="الموظفون" note="لكل موظف حسابه. عند مغادرته أوقف الحساب بدل مشاركة كلمة مرور." />
      <Team members={members.data as Member[]} isOwner={role === "owner"} ownBranch={branch_id} branches={branches.map((b) => ({ id: b.id, name: b.name }))}
        invites={invites.data.map((i) => ({ id: i.id, email: i.email, role: i.role, expired: new Date(i.expires_at) < now }))} />
    </>
  );
}
