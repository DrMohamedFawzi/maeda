import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { RANK } from "./labels";
import { userClient } from "./supabase/server";
import type { Branch, Membership, Restaurant, Role } from "./types";

export const CONTEXT_COOKIE = "maeda_restaurant";
export const RESTAURANT_COLUMNS = "id,name,slug,description,city,logo_path,currency,is_published,is_indexable";
export const BRANCH_COLUMNS =
  "id,restaurant_id,name,address,phone,timezone,opening_hours,tax_rate,prices_include_tax,accepting_orders,allow_dine_in,allow_pickup,auto_accept,prep_minutes,is_active";

export const getUser = cache(async () => {
  const supabase = await userClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser(next = "/dashboard") {
  const user = await getUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(next)}`);
  return user;
}

export const getMemberships = cache(async (): Promise<Membership[]> => {
  const user = await requireUser();
  const supabase = await userClient();
  const [members, branches] = await Promise.all([
    supabase.from("restaurant_members").select(`role, branch_id, restaurant:restaurants(${RESTAURANT_COLUMNS})`)
      .eq("user_id", user.id).eq("is_active", true).order("created_at"),
    supabase.from("branches").select(BRANCH_COLUMNS).order("created_at"),
  ]);
  if (members.error || branches.error) throw new Error("memberships", { cause: members.error ?? branches.error });
  const rows = members.data as unknown as { role: Role; branch_id: string | null; restaurant: Restaurant | null }[];
  // المطعم المحذوف يعود null لأن RLS يخفيه
  return rows.flatMap((m) => m.restaurant
    ? [{ ...m, restaurant: m.restaurant, branches: (branches.data as Branch[]).filter((b) => b.restaurant_id === m.restaurant!.id) }]
    : []);
});

/** المطعم النشط: آخر ما اختاره المستخدم، بعد التأكد أنه ما زال عضوًا فيه. */
export async function currentMembership(): Promise<Membership> {
  const list = await getMemberships();
  const first = list[0];
  if (!first) redirect("/onboarding");
  const chosen = (await cookies()).get(CONTEXT_COOKIE)?.value;
  return list.find((m) => m.restaurant.id === chosen) ?? first;
}

/** wide: يشترط صلاحية على كل الفروع لا فرع واحد. الواجهة تتحقق هنا، وRLS يتحقق من جديد. */
export async function requireRestaurant(role: Role, { wide = false } = {}) {
  const membership = await currentMembership();
  if (RANK[membership.role] < RANK[role] || (wide && membership.branch_id)) redirect("/forbidden");
  return membership;
}

export async function requireBranch(branchId: string, role: Role) {
  const membership = (await getMemberships()).find((m) => m.branches.some((b) => b.id === branchId));
  if (!membership) notFound();
  if (RANK[membership.role] < RANK[role]) redirect("/forbidden");
  return { ...membership, branch: membership.branches.find((b) => b.id === branchId)! };
}
