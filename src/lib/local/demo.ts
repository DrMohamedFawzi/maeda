import "server-only";
import { randomUUID } from "node:crypto";
import menu from "../../../supabase/local/demo-menu.json";
import type { Run } from "./database";

type Dish = [name: string, description: string, price: number, tags: string[]];
type Section = [name: string, groups: string[], dishes: Dish[]];

const GROUPS: Record<string, [name: string, min: number, max: number, options: [string, number][]]> = {
  size: ["الحجم", 1, 1, [["عادي", 0], ["كبير", 6]]],
  extras: ["إضافات", 0, 4, [["جبنة شيدر", 4], ["بصل مكرمل", 3], ["فطر", 4], ["هالبينو", 2]]],
  cook: ["درجة الطهي", 1, 1, [["متوسط", 0], ["مطهو جيدًا", 0]]],
  cup: ["حجم الكوب", 1, 1, [["صغير", 0], ["كبير", 3]]],
};
const PEOPLE = [["owner", "سامر عوض"], ["manager", "هبة نصار"], ["cashier", "رامي خليل"], ["kitchen", "أبو يوسف"]] as const;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

/** مطعم تجربة كامل. يعمل مرة واحدة، على قاعدة بلا مستخدمين، وفقط حين يُضبط DEMO_PASSWORD. */
export async function seedDemo(run: Run) {
  const password = process.env.DEMO_PASSWORD;
  if (!password) return;
  if (password.length < 10) { console.error("DEMO_PASSWORD أقصر من 10 أحرف، فلم تُنشأ بيانات التجربة."); return; }
  if ((await run("select 1 from auth.users limit 1")).length) return;

  const { hashPassword } = await import("./auth");
  const one = async (sql: string, params: unknown[] = []) => Object.values((await run(sql, params))[0]!)[0] as string;
  const ids: Record<string, string> = {};
  for (const [key, name] of PEOPLE) {
    ids[key] = await one("insert into auth.users (email, password_hash, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3::text::jsonb) returning id::text",
      [`${key}@example.test`, await hashPassword(password), JSON.stringify({ full_name: name })]);
  }
  // بقية الخطوات باسم المالك وعبر دوال المشروع نفسها
  await run("select set_config('request.jwt.claims', $1::text, true)", [JSON.stringify({ sub: ids.owner })]);
  const hours = JSON.stringify(Object.fromEntries(["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [d, [{ open: "00:00", close: "00:00" }]])));
  const created = JSON.parse(await one(`select public.create_restaurant('مطعم التجربة', 'demo', 'ILS', 'رام الله', 'الرئيسي', 'شارع ركب، مقابل البلدية', '022950000',
    'Asia/Hebron', $1::text::jsonb, 16, true, 'empty')::text`, [hours])) as { restaurant_id: string; branch_id: string };
  const { restaurant_id: rid, branch_id: bid } = created;
  await run("update public.restaurants set is_published = true, is_indexable = false, description = 'برجر ومشاوٍ عربية على الفحم، ومقبلات تُحضّر كل صباح.' where id = $1::uuid", [rid]);
  await run("insert into public.branches (restaurant_id, name, address, opening_hours, tax_rate) values ($1::uuid, 'المول', 'الطابق الثاني، ساحة المطاعم', $2::text::jsonb, 16)", [rid, hours]);

  const groups: Record<string, { id: string; required: boolean; options: string[] }> = {};
  for (const [key, [name, min, max, options]] of Object.entries(GROUPS)) {
    const id = await one("select public.save_modifier_group(null, $1::uuid, $2, $3::int, $4::int, $5::text::jsonb)::text",
      [rid, name, String(min), String(max), JSON.stringify(options.map(([n, p]) => ({ id: null, name: n, price: p * 100, available: true })))]);
    const rows = await run("select id::text as id from public.modifier_options where group_id = $1::uuid", [id]);
    groups[key] = { id, required: min > 0, options: rows.map((r) => r.id as string) };
  }
  const items: { id: string; groups: string[] }[] = [];
  for (const [position, [name, keys, dishes]] of (menu as unknown as Section[]).entries()) {
    const category = await one("insert into public.menu_categories (restaurant_id, name, position) values ($1::uuid, $2, $3::int) returning id::text", [rid, name, String(position)]);
    for (const [dish, description, price, tags] of dishes) {
      const id = await one("select public.save_menu_item(null, $1::uuid, $2::text::jsonb, $3::text::uuid[])::text", [rid,
        JSON.stringify({ category_id: category, name: dish, description, price: price * 100, tags, is_active: true, calories: null, image_path: null }), `{${keys.map((k) => groups[k]!.id).join(",")}}`]);
      items.push({ id, groups: keys });
    }
  }
  const tables = (await run("insert into public.tables (branch_id, label, seats) select $1::uuid, n::text, 4 from generate_series(1, 12) n returning id::text as id", [bid])).map((r) => r.id as string);
  for (const [key, role, branch] of [["manager", "manager", null], ["cashier", "staff", bid], ["kitchen", "kitchen", bid]] as const) {
    await run("insert into public.restaurant_members (restaurant_id, user_id, role, branch_id) values ($1::uuid, $2::uuid, $3::text::public.member_role, $4::uuid)", [rid, ids[key], role, branch]);
  }

  for (let i = 0; i < 150; i++) {
    const lines = Array.from({ length: 1 + Math.floor(Math.random() * 4) }, () => {
      const item = pick(items);
      return { item_id: item.id, quantity: pick([1, 1, 1, 2]), note: "", option_ids: item.groups.filter((g) => groups[g]!.required).map((g) => pick(groups[g]!.options)) };
    });
    const table = i % 3 ? pick(tables) : null;
    const order = await one("select (public.create_manual_order($1::uuid, $2::text::public.order_type, $3::uuid, '', '', $4::text::jsonb, '', $5::uuid))->>'id'",
      [bid, table ? "dine_in" : "pickup", table, JSON.stringify(lines), randomUUID()]);
    if (i % 15 === 0) await run("select public.cancel_order($1::uuid, 'customer_request')", [order]);
    else {
      await run("select public.transition_order($1::uuid, 'start'), public.transition_order($1::uuid, 'ready')", [order]);
      await run("select public.record_payment($1::uuid, $2::text::public.payment_method)", [order, pick(["cash", "cash", "card_terminal"])]);
      await run("select public.transition_order($1::uuid, 'complete')", [order]);
    }
    // على 14 يومًا مضت كي تمتلئ التقارير
    await run(`update public.orders set created_at = t.at, accepted_at = t.at + interval '1 minute', ready_at = t.at + make_interval(mins => $3::int),
      business_date = (t.at at time zone 'Asia/Hebron')::date, number = 1000 + $4::int
      from (select date_trunc('day', now()) - make_interval(days => $2::int) + make_interval(hours => $5::int, mins => $6::int) as at) t where id = $1::uuid`,
      [order, String(1 + (i % 14)), String(9 + Math.floor(Math.random() * 13)), String(i), String(pick([8, 9, 10, 10, 11, 14, 15, 16, 16, 17, 17, 18])), String(Math.floor(Math.random() * 60))]);
  }
}
