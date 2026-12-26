import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { MenuManager, PublishBar, type AdminCategory, type AdminGroup } from "@/features/admin/menu-manager";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "القائمة" };

export default async function MenuAdminPage() {
  const { restaurant, role } = await requireRestaurant("manager", { wide: true });
  const db = await userClient();
  const [categories, items, groups] = await Promise.all([
    db.from("menu_categories").select("id,name,available_from,available_to").eq("restaurant_id", restaurant.id).is("deleted_at", null).order("position").order("created_at"),
    db.from("menu_items").select("id,category_id,name,price,is_active,image_path").eq("restaurant_id", restaurant.id).is("deleted_at", null).order("position").order("created_at"),
    db.from("modifier_groups").select("id,name,min_select,max_select,modifier_options(id,name,price_delta,is_available,position)").eq("restaurant_id", restaurant.id).order("created_at"),
  ]);
  const error = categories.error ?? items.error ?? groups.error;
  if (error) throw new Error("menu", { cause: error });
  const list: AdminCategory[] = categories.data!.map((c) => ({ ...c, items: items.data!.filter((i) => i.category_id === c.id) }));
  const adminGroups: AdminGroup[] = groups.data!.map((g) => ({
    id: g.id, name: g.name, min: g.min_select, max: g.max_select,
    options: [...g.modifier_options].sort((a, b) => a.position - b.position).map((o) => ({ id: o.id, name: o.name, price: o.price_delta, available: o.is_available })),
  }));
  return (
    <>
      <PageHead title="القائمة" note="مشتركة بين كل الفروع. لتغيير سعر صنف في فرع واحد استخدم صفحة التوفر." />
      <PublishBar published={restaurant.is_published} slug={restaurant.slug} canPublish={role === "owner"} hasItems={items.data!.length > 0} />
      <MenuManager categories={list} groups={adminGroups} currency={restaurant.currency} />
    </>
  );
}
