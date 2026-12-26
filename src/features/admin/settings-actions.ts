"use server";
import { refresh, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { done, failed, type Result } from "@/lib/action";
import { toAppError } from "@/lib/errors";
import { menuTag } from "@/lib/menu";
import { CONTEXT_COOKIE, requireBranch, requireRestaurant, requireUser } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import { branch, fieldErrors, id as idSchema, onboarding, restaurant as restaurantSchema } from "@/lib/validators";

const INVALID = "راجع الحقول المعلّمة.";
const COOKIE = { path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 31_536_000 } as const;

export async function createRestaurant(input: unknown): Promise<Result> {
  await requireUser("/onboarding");
  const parsed = onboarding.safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  const v = parsed.data;
  const { data, error } = await (await userClient()).rpc("create_restaurant", {
    p_name: v.name, p_slug: v.slug, p_currency: v.currency, p_city: v.city, p_branch_name: v.branch_name, p_address: v.address, p_phone: v.phone,
    p_timezone: v.timezone, p_hours: v.opening_hours, p_tax_rate: v.tax_rate, p_include_tax: v.prices_include_tax, p_template: v.template,
  });
  if (error) { const e = toAppError(error); return failed(e, e.code === "SLUG_TAKEN" ? { slug: e.message } : undefined); }
  (await cookies()).set(CONTEXT_COOKIE, (data as { restaurant_id: string }).restaurant_id, COOKIE);
  redirect("/dashboard/menu");
}

export async function saveRestaurant(input: unknown): Promise<Result> {
  const parsed = restaurantSchema.safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  const { restaurant } = await requireRestaurant("owner");
  if (parsed.data.logo_path && !parsed.data.logo_path.startsWith(`${restaurant.id}/`)) return failed(INVALID);
  const { error } = await (await userClient()).from("restaurants").update(parsed.data).eq("id", restaurant.id);
  if (error) { const e = toAppError(error); return failed(e, e.code === "DUPLICATE" ? { slug: "هذا الرابط مستخدم. جرّب غيره." } : undefined); }
  updateTag(menuTag(restaurant.slug)); updateTag(menuTag(parsed.data.slug)); refresh();
  return done(undefined);
}

export async function deleteRestaurant(confirmSlug: string): Promise<Result> {
  const { restaurant } = await requireRestaurant("owner");
  const { error } = await (await userClient()).rpc("delete_restaurant", { p_restaurant: restaurant.id, p_confirm_slug: String(confirmSlug).trim() });
  if (error) return failed(toAppError(error));
  updateTag(menuTag(restaurant.slug));
  (await cookies()).delete(CONTEXT_COOKIE);
  redirect("/dashboard");
}

export async function saveBranch(id: string | null, input: unknown): Promise<Result> {
  const parsed = branch.safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  const db = await userClient();
  let slug, error;
  if (id) {
    const m = await requireBranch(id, "manager");
    slug = m.restaurant.slug;
    const { tax_rate, prices_include_tax, is_active, ...daily } = parsed.data;
    ({ error } = await db.from("branches").update(m.role === "owner" ? { ...daily, tax_rate, prices_include_tax, is_active } : daily).eq("id", id));
  } else {
    const { restaurant } = await requireRestaurant("owner");
    slug = restaurant.slug;
    // is_active يبقى بقيمته الافتراضية. ولا نطلب إعادة الصف: سياسة القراءة لا ترى الفرع قبل اكتمال إدراجه.
    ({ error } = await db.from("branches").insert({ ...parsed.data, is_active: undefined, restaurant_id: restaurant.id }));
  }
  if (error) return failed(toAppError(error));
  updateTag(menuTag(slug)); refresh();
  return done(undefined);
}

const tableInput = z.object({ label: z.string().trim().min(1, "اسم الطاولة مطلوب").max(20), seats: z.number().int().min(1).max(30).nullable() });
export async function addTables(branchId: string, tables: unknown): Promise<Result> {
  const parsed = z.array(tableInput).min(1).max(60, "60 طاولة كحد أقصى في المرة").safeParse(tables);
  if (!parsed.success) return failed(parsed.error.issues[0]?.message ?? INVALID);
  await requireBranch(branchId, "manager");
  const { error } = await (await userClient()).from("tables").insert(parsed.data.map((t) => ({ ...t, branch_id: branchId })));
  if (error) return failed(error.code === "23505" ? "إحدى هذه الطاولات موجودة مسبقًا في الفرع." : toAppError(error));
  refresh();
  return done(undefined);
}
export async function updateTable(branchId: string, id: string, change: { is_active?: boolean; rotate?: boolean }): Promise<Result> {
  if (!idSchema.safeParse(id).success) return failed(INVALID);
  await requireBranch(branchId, "manager");
  const db = await userClient();
  const { error } = change.rotate ? await db.rpc("rotate_table_code", { p_table: id })
    : await db.from("tables").update({ is_active: change.is_active === true }).eq("id", id).eq("branch_id", branchId);
  if (error) return failed(toAppError(error));
  refresh();
  return done(undefined);
}

export async function switchRestaurant(form: FormData) {
  const id = idSchema.safeParse(form.get("id"));
  if (id.success) (await cookies()).set(CONTEXT_COOKIE, id.data, COOKIE);
  redirect("/dashboard");
}
