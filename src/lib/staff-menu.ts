import "server-only";
import { userClient } from "./supabase/server";
import type { Branch, MenuCategory, MenuGroup, MenuItem, PublicBranch, PublicMenu, Restaurant } from "./types";

type Row = MenuItem & {
  category_id: string; is_active: boolean; position: number;
  item_modifier_groups: { position: number; group: { id: string; name: string; min_select: number; max_select: number; modifier_options: { id: string; name: string; price_delta: number; is_available: boolean; position: number }[] } }[];
};

/** قائمة الكاشير: بصلاحية الموظف، وتعمل حتى قبل نشر القائمة للزبائن. */
export async function getStaffMenu(restaurant: Restaurant, branch: Branch) {
  const db = await userClient();
  const [categories, items, overrides] = await Promise.all([
    db.from("menu_categories").select("id,name,available_from,available_to").eq("restaurant_id", restaurant.id).is("deleted_at", null).order("position"),
    db.from("menu_items").select("id,category_id,name,description,price,image_path,calories,tags,is_active,position,item_modifier_groups(position,group:modifier_groups(id,name,min_select,max_select,modifier_options(id,name,price_delta,is_available,position)))")
      .eq("restaurant_id", restaurant.id).is("deleted_at", null).order("position"),
    db.from("branch_item_overrides").select("item_id,price_override,is_available,unavailable_until").eq("branch_id", branch.id),
  ]);
  const error = categories.error ?? items.error ?? overrides.error;
  if (error) throw new Error("staff menu", { cause: error });

  const rows = items.data as unknown as Row[];
  const groupsOf = (row: Row): MenuGroup[] => [...row.item_modifier_groups].sort((a, b) => a.position - b.position).map(({ group: g }) => ({
    id: g.id, name: g.name, min: g.min_select, max: g.max_select,
    options: g.modifier_options.filter((o) => o.is_available).sort((a, b) => a.position - b.position).map((o) => ({ id: o.id, name: o.name, price: o.price_delta })),
  }));
  const now = Date.now();
  const live = overrides.data!.map((o) => ({ ...o, available: o.is_available || (o.unavailable_until !== null && new Date(o.unavailable_until).getTime() <= now) }));
  const menu: PublicMenu = {
    ...restaurant, branches: [],
    categories: (categories.data as Omit<MenuCategory, "items">[]).map((c) => ({
      ...c, items: rows.filter((i) => i.category_id === c.id && i.is_active).map((i) => ({ ...i, groups: groupsOf(i) })),
    })),
  };
  const publicBranch: PublicBranch = { ...branch, prices: Object.fromEntries(live.flatMap((o) => (o.price_override === null ? [] : [[o.item_id, o.price_override]]))) };
  return { menu, branch: publicBranch, overrides: live, unavailable: live.filter((o) => !o.available).map((o) => o.item_id as string) };
}
