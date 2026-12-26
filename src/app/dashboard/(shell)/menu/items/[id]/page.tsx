import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHead } from "@/components/ui";
import { ItemForm, type EditableItem } from "@/features/admin/item-form";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import { id as idSchema } from "@/lib/validators";

export const metadata: Metadata = { title: "الصنف" };

export default async function ItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ category?: string }> }) {
  const { restaurant } = await requireRestaurant("manager", { wide: true });
  const { id } = await params;
  const db = await userClient();
  const [categories, groups] = await Promise.all([
    db.from("menu_categories").select("id,name").eq("restaurant_id", restaurant.id).is("deleted_at", null).order("position"),
    db.from("modifier_groups").select("id,name,modifier_options(name,position)").eq("restaurant_id", restaurant.id).order("created_at"),
  ]);
  if (categories.error || groups.error) throw new Error("item form", { cause: categories.error ?? groups.error });
  if (!categories.data.length) redirect("/dashboard/menu");

  let item: EditableItem | null = null;
  if (id !== "new") {
    if (!idSchema.safeParse(id).success) notFound();
    const { data } = await db.from("menu_items").select("id,category_id,name,description,price,image_path,calories,tags,is_active,item_modifier_groups(group_id,position)")
      .eq("id", id).eq("restaurant_id", restaurant.id).is("deleted_at", null).maybeSingle();
    if (!data) notFound();
    const { item_modifier_groups: linked, ...rest } = data;
    item = { ...rest, groups: [...linked].sort((a, b) => a.position - b.position).map((g) => g.group_id) };
  }
  return (
    <>
      <PageHead title={item?.name ?? "صنف جديد"} />
      <ItemForm item={item} categories={categories.data} restaurantId={restaurant.id} currency={restaurant.currency} defaultCategory={(await searchParams).category}
        groups={groups.data.map((g) => ({ id: g.id, name: g.name, summary: [...g.modifier_options].sort((a, b) => a.position - b.position).map((o) => o.name).join("، ") }))} />
    </>
  );
}
