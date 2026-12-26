"use server";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { done, failed, type Result } from "@/lib/action";
import { toAppError } from "@/lib/errors";
import { menuTag } from "@/lib/menu";
import { requireBranch, requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import { category, fieldErrors, id as idSchema, item, modifierGroup } from "@/lib/validators";

const INVALID = "راجع الحقول المعلّمة.";
const editor = async () => ({ restaurant: (await requireRestaurant("manager", { wide: true })).restaurant, db: await userClient() });
const published = (slug: string) => { updateTag(menuTag(slug)); refresh(); };

export async function saveCategory(id: string | null, input: unknown): Promise<Result> {
  const parsed = category.safeParse(input);
  if (!parsed.success || (id && !idSchema.safeParse(id).success)) return failed(INVALID, parsed.error && fieldErrors(parsed.error));
  const { restaurant, db } = await editor();
  let error;
  if (id) ({ error } = await db.from("menu_categories").update(parsed.data).eq("id", id).eq("restaurant_id", restaurant.id));
  else {
    const last = await db.from("menu_categories").select("position").eq("restaurant_id", restaurant.id).order("position", { ascending: false }).limit(1).maybeSingle();
    ({ error } = await db.from("menu_categories").insert({ ...parsed.data, restaurant_id: restaurant.id, position: (last.data?.position ?? -1) + 1 }));
  }
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

export async function deleteCategory(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return failed(INVALID);
  const { restaurant, db } = await editor();
  const { count } = await db.from("menu_items").select("id", { count: "exact", head: true }).eq("category_id", id).is("deleted_at", null);
  if (count) return failed(`في القسم ${count} من الأصناف. انقلها أو احذفها أولًا.`);
  const { error } = await db.from("menu_categories").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("restaurant_id", restaurant.id);
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

/** يعيد ترقيم كل المعرّفات بالترتيب المرسل. */
export async function reorder(table: "menu_categories" | "menu_items", ids: string[]): Promise<Result> {
  if (!["menu_categories", "menu_items"].includes(table) || !z.array(idSchema).max(300).safeParse(ids).success) return failed(INVALID);
  const { restaurant, db } = await editor();
  const results = await Promise.all(ids.map((id, position) => db.from(table).update({ position }).eq("id", id).eq("restaurant_id", restaurant.id)));
  const error = results.find((r) => r.error)?.error;
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

export async function saveItem(id: string | null, input: unknown, groups: string[]): Promise<Result<string>> {
  const parsed = item.safeParse(input);
  const valid = z.array(idSchema).max(20).safeParse(groups);
  if (!parsed.success || !valid.success || (id && !idSchema.safeParse(id).success)) return failed(INVALID, parsed.error && fieldErrors(parsed.error));
  const { restaurant, db } = await editor();
  if (parsed.data.image_path && !parsed.data.image_path.startsWith(`${restaurant.id}/`)) return failed(INVALID);
  const { data, error } = await db.rpc("save_menu_item", { p_id: id, p_restaurant: restaurant.id, p_item: parsed.data, p_groups: valid.data });
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(data as string);
}

export async function deleteItem(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return failed(INVALID);
  const { restaurant, db } = await editor();
  const { error } = await db.from("menu_items").update({ deleted_at: new Date().toISOString() }).eq("id", id).eq("restaurant_id", restaurant.id);
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

export async function saveGroup(id: string | null, input: unknown): Promise<Result<string>> {
  const parsed = modifierGroup.safeParse(input);
  if (!parsed.success || (id && !idSchema.safeParse(id).success)) return failed(parsed.error?.issues[0]?.message ?? INVALID, parsed.error && fieldErrors(parsed.error));
  const { restaurant, db } = await editor();
  const g = parsed.data;
  const { data, error } = await db.rpc("save_modifier_group", { p_id: id, p_restaurant: restaurant.id, p_name: g.name, p_min: g.min, p_max: g.max, p_options: g.options });
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(data as string);
}

export async function deleteGroup(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return failed(INVALID);
  const { restaurant, db } = await editor();
  const { error } = await db.from("modifier_groups").delete().eq("id", id).eq("restaurant_id", restaurant.id);
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

export async function saveBranchPrice(branchId: string, itemId: string, price: number | null): Promise<Result> {
  if (!idSchema.safeParse(itemId).success || !z.number().int().min(0).max(100_000_000).nullable().safeParse(price).success) return failed(INVALID);
  const { restaurant } = await requireBranch(branchId, "manager");
  const { error } = await (await userClient()).rpc("set_branch_price", { p_branch: branchId, p_item: itemId, p_price: price });
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}

export async function setPublished(value: boolean): Promise<Result> {
  const { restaurant } = await requireRestaurant("owner");
  const { error } = await (await userClient()).from("restaurants").update({ is_published: value === true }).eq("id", restaurant.id);
  if (error) return failed(toAppError(error));
  published(restaurant.slug);
  return done(undefined);
}
