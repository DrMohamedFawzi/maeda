import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// TEST_DATABASE_URL يشير إلى خادم Postgres عادي؛ ننشئ عليه قاعدة مؤقتة ونحذفها.
const ADMIN_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5432/postgres";
const DB = `maeda_test_${Date.now()}`;
const HOURS = Object.fromEntries(
  ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [d, [{ open: "00:00", close: "00:00" }]]),
);

let admin: Client;
let db: Client;
const users: Record<string, string> = {};
const A = { rid: "", bid: "", bid2: "", item: "", plain: "", group: "", opts: [] as string[], table: "", code: "" };
const B = { rid: "", bid: "", item: "", opt: "" };

type Actor = { role: "anon" | "authenticated" | "service_role"; uid?: string };
const user = (name: string): Actor => ({ role: "authenticated", uid: users[name] });
const ANON: Actor = { role: "anon" };
const SERVER: Actor = { role: "service_role" };

async function run(actor: Actor, sql: string, params: unknown[] = []) {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: actor.uid })]);
    await db.query(`set local role ${actor.role}`);
    const result = await db.query(sql, params);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}
const value = async (actor: Actor, sql: string, params: unknown[] = []) =>
  Object.values((await run(actor, sql, params)).rows[0] ?? {})[0] as never;
const root = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;

const line = (item = A.item, option_ids = [A.opts[0]], quantity = 1) => ({ item_id: item, option_ids, quantity });
const publicOrder = (over: Record<string, unknown> = {}, actor = SERVER) => {
  const o = { branch: A.bid, type: "pickup", code: null, name: "ليلى", phone: "0599000000", at: null, items: [line()], key: randomUUID(), ...over };
  return value(actor, "select public.create_public_order($1,$2,$3,$4,$5,$6,$7,'',$8)", [
    o.branch, o.type, o.code, o.name, o.phone, o.at, JSON.stringify(o.items), o.key,
  ]) as Promise<{ number: number; token: string }>;
};
const orderByToken = async (token: string) => (await root("select * from orders where public_token = $1", [token]))[0];
const go = (who: string, id: string, action: string) => run(user(who), "select public.transition_order($1,$2)", [id, action]);

async function newRestaurant(owner: string, slug: string) {
  return (await value(user(owner),
    "select public.create_restaurant('مطعم تجربة',$1,'ILS','غزة','الرئيسي','شارع الوحدة','','Asia/Hebron',$2,16,true,'fast_food')",
    [slug, JSON.stringify(HOURS)])) as { restaurant_id: string; branch_id: string };
}

beforeAll(async () => {
  admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`create database ${DB}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${DB}`;
  db = new Client({ connectionString: url.toString() });
  await db.connect();
  await db.query(readFileSync("tests/db/bootstrap.sql", "utf8"));
  const dir = "supabase/migrations";
  for (const file of readdirSync(dir).sort()) await db.query(readFileSync(join(dir, file), "utf8"));

  for (const name of ["ownerA", "manager", "branchManager", "cashier", "kitchen", "ownerB", "stranger"]) {
    users[name] = (await root("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [`${name}@example.test`]))[0].id;
  }
  const a = await newRestaurant("ownerA", "resto-a");
  const b = await newRestaurant("ownerB", "resto-b");
  Object.assign(A, { rid: a.restaurant_id, bid: a.branch_id });
  Object.assign(B, { rid: b.restaurant_id, bid: b.branch_id });
  await root("update restaurants set is_published = true");
  A.bid2 = (await root("insert into branches (restaurant_id, name, opening_hours) values ($1,'المول',$2) returning id", [A.rid, HOURS]))[0].id;

  const find = async (rid: string, name: string) => (await root("select id from menu_items where restaurant_id=$1 and name=$2", [rid, name]))[0].id;
  A.item = await find(A.rid, "برجر لحم كلاسيك");
  A.plain = await find(A.rid, "كولا");
  B.item = await find(B.rid, "كولا");
  A.group = (await root("select id from modifier_groups where restaurant_id=$1", [A.rid]))[0].id;
  A.opts = (await root("select id from modifier_options where group_id=$1 order by position", [A.group])).map((r) => r.id);
  B.opt = (await root("select id from modifier_options where restaurant_id=$1 limit 1", [B.rid]))[0].id;
  const t = (await root("insert into tables (branch_id,label) values ($1,'5') returning id, code", [A.bid]))[0];
  Object.assign(A, { table: t.id, code: t.code });

  for (const [name, role, branch] of [["manager", "manager", null], ["branchManager", "manager", A.bid2], ["cashier", "staff", A.bid], ["kitchen", "kitchen", A.bid]]) {
    await root("insert into restaurant_members (restaurant_id,user_id,role,branch_id) values ($1,$2,$3,$4)", [A.rid, users[name as string], role, branch]);
  }
});

afterAll(async () => {
  await db?.end();
  await admin?.query(`drop database if exists ${DB}`);
  await admin?.end();
});

describe("سطح الوصول", () => {
  it("RLS مفعّل على كل جدول", async () => {
    expect(await root("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity")).toEqual([]);
  });

  it("الزائر لا يقرأ أي جدول", async () => {
    const tables = await root("select tablename t from pg_tables where schemaname='public'");
    expect(tables.length).toBeGreaterThan(15);
    for (const { t } of tables) await expect(run(ANON, `select * from public.${t}`), t).rejects.toThrow(/permission denied/);
  });

  it("دوال الزائر محصورة في ست دوال قراءة", async () => {
    const rows = await root(`select proname from pg_proc where pronamespace='public'::regnamespace
      and has_function_privilege('anon', oid, 'execute') order by 1`);
    expect(rows.map((r) => r.proname)).toEqual(["get_invitation", "get_order_tracking", "get_public_availability", "get_public_menu", "list_indexable_restaurants", "resolve_table"]);
  });

  it("إنشاء الطلب العام ممنوع خارج الخادم، فلا يمكن تجاوز حد المعدل", async () => {
    await expect(publicOrder({}, ANON)).rejects.toThrow(/permission denied/);
    await expect(publicOrder({}, user("cashier"))).rejects.toThrow(/permission denied/);
  });

  it("كل دالة security definer تثبّت search_path", async () => {
    expect(await root(`select proname from pg_proc where pronamespace in ('public'::regnamespace,'app'::regnamespace)
      and prosecdef and not coalesce(array_to_string(proconfig, ',') ~ 'search_path', false)`)).toEqual([]);
  });

  it("المستخدم لا يعدّل خطته أو ملكيته أو دوره مباشرة", async () => {
    await expect(run(user("ownerA"), "update restaurants set plan='pro'")).rejects.toThrow(/permission denied/);
    await expect(run(user("ownerA"), "update restaurants set owner_id=$1", [users.stranger])).rejects.toThrow(/permission denied/);
    await expect(run(user("cashier"), "update restaurant_members set role='manager'")).rejects.toThrow(/permission denied/);
    await expect(run(user("manager"), "select token_hash from invitations")).rejects.toThrow(/permission denied/);
  });

  it("لا أحد يكتب في orders أو payments أو audit_logs مباشرة، ولا المالك", async () => {
    for (const t of ["orders", "order_items", "payments", "audit_logs", "order_events"]) {
      await expect(run(user("ownerA"), `delete from ${t}`)).rejects.toThrow(/permission denied/);
      await expect(run(user("ownerA"), `update ${t} set id = default`)).rejects.toThrow(/permission denied/);
    }
  });
});

describe("العزل بين المطاعم", () => {
  it("مالك (ب) لا يرى صفًا واحدًا من مطعم (أ) في أي جدول", async () => {
    await publicOrder();
    const cols = await root(`select c.relname t, a.attname c from pg_class c join pg_attribute a on a.attrelid = c.oid
      where c.relnamespace='public'::regnamespace and c.relkind='r' and a.attname in ('restaurant_id','branch_id')
      and has_column_privilege('authenticated', c.oid, a.attnum, 'select')`);
    expect(cols.length).toBeGreaterThan(8);
    for (const { t, c } of cols) {
      const ids = c === "branch_id" ? [A.bid, A.bid2] : [A.rid];
      expect((await run(user("ownerB"), `select 1 from public.${t} where ${c} = any($1)`, [ids])).rowCount, `${t}.${c}`).toBe(0);
    }
    for (const t of ["order_items", "payments", "order_events"]) expect((await run(user("ownerB"), `select 1 from ${t}`)).rowCount).toBe(0);
  });

  it("مالك (ب) لا يغيّر شيئًا في مطعم (أ)", async () => {
    const o = await orderByToken((await publicOrder()).token);
    expect((await run(user("ownerB"), "update menu_items set price=0 where restaurant_id=$1", [A.rid])).rowCount).toBe(0);
    expect((await run(user("ownerB"), "update branches set tax_rate=0 where id=$1", [A.bid])).rowCount).toBe(0);
    await expect(go("ownerB", o.id, "accept")).rejects.toThrow("ORDER_NOT_FOUND");
    await expect(run(user("ownerB"), "select cancel_order($1,'other')", [o.id])).rejects.toThrow("ORDER_NOT_FOUND");
    await expect(run(user("ownerB"), "select get_report($1,null,current_date,current_date)", [A.rid])).rejects.toThrow("FORBIDDEN");
    await expect(run(user("ownerB"), "select get_kitchen_orders($1)", [A.bid])).rejects.toThrow("FORBIDDEN");
    await expect(run(user("ownerB"), "select set_item_availability($1,$2,false)", [A.bid, A.item])).rejects.toThrow("FORBIDDEN");
    await expect(run(user("ownerB"), "select create_invitation($1,'x@example.test','manager',null)", [A.rid])).rejects.toThrow("FORBIDDEN");
    expect(await value(user("ownerB"), "select list_members($1)", [A.rid])).toEqual([]);
  });

  it("القيود المركبة ترفض ربط صنف بقسم أو مجموعة من مطعم آخر", async () => {
    const cat = (await root("select id from menu_categories where restaurant_id=$1 limit 1", [B.rid]))[0].id;
    await expect(run(user("ownerA"), "insert into menu_items (restaurant_id,category_id,name,price) values ($1,$2,'صنف',1)", [A.rid, cat])).rejects.toThrow(/foreign key/);
    await expect(run(user("ownerA"), "insert into item_modifier_groups (restaurant_id,item_id,group_id) values ($1,$2,$3)", [A.rid, B.item, A.group])).rejects.toThrow(/foreign key/);
  });

  it("رفع الصور محصور بمجلد المطعم وبالمدير", async () => {
    const put = (who: string, path: string) => run(user(who), "insert into storage.objects (bucket_id,name) values ('menu-images',$1)", [path]);
    await put("manager", `${A.rid}/${randomUUID()}.webp`);
    await expect(put("ownerB", `${A.rid}/${randomUUID()}.webp`)).rejects.toThrow(/row-level security/);
    await expect(put("cashier", `${A.rid}/${randomUUID()}.webp`)).rejects.toThrow(/row-level security/);
    await expect(put("manager", `${A.rid}/x.svg`)).rejects.toThrow(/row-level security/);
  });

  it("قناة الفرع لا يستمع إليها غير أعضائه", async () => {
    const listen = async (who: string, topic: string) => {
      await db.query("begin");
      await db.query("select set_config('request.jwt.claims',$1,true), set_config('realtime.topic',$2,true)", [JSON.stringify({ sub: users[who] }), topic]);
      await db.query("set local role authenticated");
      const n = (await db.query("select 1 from realtime.messages where topic=$1", [topic])).rowCount ?? 0;
      await db.query("rollback");
      return n;
    };
    await publicOrder();
    expect(await listen("kitchen", `branch:${A.bid}`)).toBeGreaterThan(0);
    expect(await listen("ownerB", `branch:${A.bid}`)).toBe(0);
    expect(await listen("branchManager", `branch:${A.bid}`)).toBe(0);
  });
});

describe("الأدوار داخل المطعم", () => {
  it("المطبخ لا يرى جدول الطلبات ولا هاتف الزبون ولا المبالغ", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await go("cashier", o.id, "accept");
    expect((await run(user("kitchen"), "select 1 from orders")).rowCount).toBe(0);
    expect((await run(user("kitchen"), "select 1 from order_items")).rowCount).toBe(0);
    const list = JSON.stringify(await value(user("kitchen"), "select get_kitchen_orders($1)", [A.bid]));
    expect(list).toContain(o.id);
    expect(list).not.toMatch(/0599000000|ليلى|total/);
  });

  it("المطبخ: بدء وجاهز فقط", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await expect(go("kitchen", o.id, "accept")).rejects.toThrow("FORBIDDEN");
    await go("cashier", o.id, "accept");
    await go("kitchen", o.id, "start");
    await go("kitchen", o.id, "ready");
    await expect(go("kitchen", o.id, "complete")).rejects.toThrow("FORBIDDEN");
    await expect(run(user("kitchen"), "select cancel_order($1,'other')", [o.id])).rejects.toThrow("FORBIDDEN");
    await expect(run(user("kitchen"), "select record_payment($1,'cash')", [o.id])).rejects.toThrow("FORBIDDEN");
    await expect(run(user("kitchen"), "select get_report($1,$2,current_date,current_date)", [A.rid, A.bid])).rejects.toThrow("FORBIDDEN");
  });

  it("الإلغاء بعد بدء التحضير للمدير فقط ويُسجَّل", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await go("cashier", o.id, "accept");
    await go("kitchen", o.id, "start");
    await expect(run(user("cashier"), "select cancel_order($1,'other')", [o.id])).rejects.toThrow("FORBIDDEN");
    await run(user("manager"), "select cancel_order($1,'out_of_stock')", [o.id]);
    expect((await run(user("ownerA"), "select 1 from audit_logs where action='order.cancelled' and entity_id=$1", [o.id])).rowCount).toBe(1);
    expect((await run(user("manager"), "select 1 from audit_logs")).rowCount).toBe(0);
  });

  it("إلغاء طلب مدفوع يحتاج مديرًا ويسجل الاسترداد", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await run(user("cashier"), "select record_payment($1,'cash')", [o.id]);
    await expect(run(user("cashier"), "select cancel_order($1,'other')", [o.id])).rejects.toThrow("FORBIDDEN");
    await run(user("manager"), "select cancel_order($1,'other')", [o.id]);
    expect((await root("select payment_status from orders where id=$1", [o.id]))[0].payment_status).toBe("refunded");
    expect((await root("select amount = refunded_amount ok from payments where order_id=$1", [o.id]))[0].ok).toBe(true);
  });

  it("مدير فرع لا يمس الفرع الآخر ولا القائمة المشتركة", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await expect(go("branchManager", o.id, "accept")).rejects.toThrow("ORDER_NOT_FOUND");
    expect((await run(user("branchManager"), "select 1 from orders where branch_id=$1", [A.bid])).rowCount).toBe(0);
    expect((await run(user("branchManager"), "update menu_items set price=1")).rowCount).toBe(0);
    await expect(run(user("branchManager"), "select get_report($1,null,current_date,current_date)", [A.rid])).rejects.toThrow("FORBIDDEN");
    await run(user("branchManager"), "select set_branch_price($1,$2,3000)", [A.bid2, A.item]);
    await expect(run(user("branchManager"), "select set_branch_price($1,$2,3000)", [A.bid, A.item])).rejects.toThrow("FORBIDDEN");
  });

  it("الضريبة للمالك فقط", async () => {
    await expect(run(user("manager"), "update branches set tax_rate=0 where id=$1", [A.bid])).rejects.toThrow("FORBIDDEN");
    await run(user("manager"), "update branches set prep_minutes=25 where id=$1", [A.bid]);
    expect((await run(user("cashier"), "update branches set prep_minutes=5 where id=$1", [A.bid])).rowCount).toBe(0);
  });

  it("الكاشير يرى تقرير يومه فقط", async () => {
    const today = (await root("select coalesce(app.open_business_date(opening_hours,timezone,now()),(now() at time zone timezone)::date)::text d from branches where id=$1", [A.bid]))[0].d;
    await run(user("cashier"), "select get_report($1,$2,$3,$3)", [A.rid, A.bid, today]);
    await expect(run(user("cashier"), "select get_report($1,$2,$3::date-1,$3)", [A.rid, A.bid, today])).rejects.toThrow("FORBIDDEN");
  });

  it("الموظف الموقوف يفقد الوصول فورًا", async () => {
    await root("update restaurant_members set is_active=false where user_id=$1", [users.cashier]);
    expect((await run(user("cashier"), "select 1 from orders")).rowCount).toBe(0);
    expect((await run(user("cashier"), "select 1 from restaurants")).rowCount).toBe(0);
    await root("update restaurant_members set is_active=true where user_id=$1", [users.cashier]);
  });
});

describe("الدعوات والعضويات", () => {
  const invite = (who: string, email: string, role: string, branch: string | null) =>
    value(user(who), "select create_invitation($1,$2,$3,$4)", [A.rid, email, role, branch]) as Promise<string>;

  it("لا أحد يمنح دورًا فوق صلاحيته", async () => {
    await expect(invite("manager", "x@example.test", "manager", null)).rejects.toThrow("FORBIDDEN");
    await expect(invite("ownerA", "x@example.test", "owner", null)).rejects.toThrow("FORBIDDEN");
    await expect(invite("branchManager", "x@example.test", "staff", A.bid)).rejects.toThrow("FORBIDDEN");
    await expect(invite("branchManager", "x@example.test", "staff", null)).rejects.toThrow("FORBIDDEN");
    await expect(invite("cashier", "x@example.test", "kitchen", A.bid)).rejects.toThrow("FORBIDDEN");
  });

  it("الدعوة لصاحب البريد فقط، ولمرة واحدة، ورمزها غير مخزّن", async () => {
    const token = await invite("branchManager", "Stranger@example.test", "staff", A.bid2);
    expect(await root("select 1 from invitations where position($1 in invitations::text) > 0", [token])).toEqual([]);
    await expect(run(user("ownerB"), "select accept_invitation($1)", [token])).rejects.toThrow("INVITE_EMAIL_MISMATCH");
    await run(user("stranger"), "select accept_invitation($1)", [token]);
    await expect(run(user("stranger"), "select accept_invitation($1)", [token])).rejects.toThrow("INVITE_INVALID");
  });

  it("المدير لا يعدّل نفسه أو مديرًا آخر أو المالك", async () => {
    const id = async (n: string) => (await root("select id from restaurant_members where user_id=$1 and restaurant_id=$2", [users[n], A.rid]))[0].id;
    for (const target of ["manager", "branchManager", "ownerA"]) {
      await expect(run(user("manager"), "select update_member($1,'staff',null,false)", [await id(target)])).rejects.toThrow("FORBIDDEN");
    }
    await expect(run(user("manager"), "select update_member($1,'manager',null,true)", [await id("cashier")])).rejects.toThrow("FORBIDDEN");
  });
});

describe("سلامة الطلب", () => {
  it("السعر من القاعدة مهما أرسل العميل، مع الضريبة الشاملة", async () => {
    const { token } = await publicOrder({ items: [{ ...line(A.item, [A.opts[1]], 2), price: 1, unit_price: 1 }] });
    const o = await orderByToken(token);
    expect([o.subtotal, o.total, o.tax]).toEqual(["6600", "6600", "910"]);
  });

  it("خيارات ناقصة أو زائدة أو مكررة أو من مطعم آخر مرفوضة", async () => {
    for (const opts of [[], A.opts, [A.opts[0], A.opts[0]], [B.opt]]) {
      await expect(publicOrder({ items: [line(A.item, opts)] })).rejects.toThrow("OPTIONS_INVALID");
    }
    await expect(publicOrder({ items: [line(A.plain, [A.opts[0]])] })).rejects.toThrow("OPTIONS_INVALID");
    await expect(publicOrder({ items: [line(B.item, [])] })).rejects.toThrow("ITEM_UNAVAILABLE");
  });

  it("كميات وسلال غير صالحة مرفوضة", async () => {
    for (const items of [[], [line(A.item, undefined, 0)], [line(A.item, undefined, -3)], [line(A.item, undefined, 21)]]) {
      await expect(publicOrder({ items })).rejects.toThrow("CART_INVALID");
    }
  });

  it("الصنف المعطّل يُرفض ثم يعود وحده عند انتهاء مدته", async () => {
    await run(user("kitchen"), "select set_item_availability($1,$2,false,now()+interval '1 hour')", [A.bid, A.plain]);
    await expect(publicOrder({ items: [line(A.plain, [])] })).rejects.toThrow("ITEM_UNAVAILABLE");
    await root("update branch_item_overrides set unavailable_until=now()-interval '1 minute' where item_id=$1", [A.plain]);
    await publicOrder({ items: [line(A.plain, [])] });
  });

  it("فرع متوقف أو مغلق أو مطعم غير منشور لا يستقبل", async () => {
    await run(user("cashier"), "select set_accepting_orders($1,false)", [A.bid]);
    await expect(publicOrder()).rejects.toThrow("ORDER_BRANCH_CLOSED");
    await run(user("cashier"), "select set_accepting_orders($1,true)", [A.bid]);
    await root("update branches set opening_hours='{}' where id=$1", [A.bid]);
    await expect(publicOrder()).rejects.toThrow("ORDER_BRANCH_CLOSED");
    await root("update branches set opening_hours=$2 where id=$1", [A.bid, HOURS]);
    await root("update restaurants set is_published=false where id=$1", [A.rid]);
    await expect(publicOrder()).rejects.toThrow("BRANCH_NOT_FOUND");
    await root("update restaurants set is_published=true where id=$1", [A.rid]);
  });

  it("إعادة الإرسال بنفس المفتاح لا تنشئ طلبًا ثانيًا", async () => {
    const key = randomUUID();
    expect(await publicOrder({ key })).toEqual(await publicOrder({ key }));
  });

  it("رمز طاولة خاطئ مرفوض، وخمسة طلبات معلّقة حد الطاولة", async () => {
    await expect(publicOrder({ type: "dine_in", code: "nope" })).rejects.toThrow("TABLE_INVALID");
    for (let i = 0; i < 5; i++) await publicOrder({ type: "dine_in", code: A.code });
    await expect(publicOrder({ type: "dine_in", code: A.code })).rejects.toThrow("TOO_MANY_PENDING");
  });

  it("الانتقال المكرر من جهازين يعطي تعارضًا، والتسليم يتطلب الدفع", async () => {
    const o = await orderByToken((await publicOrder()).token);
    await go("cashier", o.id, "accept");
    await expect(go("manager", o.id, "accept")).rejects.toThrow("ORDER_CONFLICT");
    await expect(go("kitchen", o.id, "ready")).rejects.toThrow("ORDER_CONFLICT");
    await go("kitchen", o.id, "start");
    await go("kitchen", o.id, "ready");
    await expect(go("cashier", o.id, "complete")).rejects.toThrow("PAYMENT_REQUIRED");
    await run(user("cashier"), "select record_payment($1,'cash')", [o.id]);
    await expect(run(user("cashier"), "select record_payment($1,'cash')", [o.id])).rejects.toThrow("ORDER_CONFLICT");
    await go("cashier", o.id, "complete");
    const report = (await value(user("ownerA"), "select get_report($1,$2,$3,$3)", [A.rid, A.bid, o.business_date])) as { sales: number; orders: number };
    const [{ s, n }] = await root("select sum(total)::int s, count(*)::int n from orders where status='completed' and branch_id=$1", [A.bid]);
    expect([report.sales, report.orders]).toEqual([s, n]);
  });

  it("تعديل القائمة لا يغيّر طلبًا سابقًا", async () => {
    const { token } = await publicOrder();
    await run(user("ownerA"), "update menu_items set name='اسم جديد', price=9900 where id=$1", [A.item]);
    const t = (await value(ANON, "select get_order_tracking($1)", [token])) as { total: number; items: { name: string }[] };
    expect([t.total, t.items[0].name]).toEqual([2800, "برجر لحم كلاسيك"]);
    expect(JSON.stringify(t)).not.toMatch(/0599000000|ليلى/);
    expect(await value(ANON, "select get_order_tracking('short')")).toBeNull();
  });

  it("يوم العمل يبقى نفسه بعد منتصف الليل", async () => {
    const h = JSON.stringify({ thu: [{ open: "18:00", close: "02:00" }] });
    const at = async (ts: string) => (await root("select app.open_business_date($1,'Asia/Hebron',$2::timestamp at time zone 'Asia/Hebron')::text d", [h, ts]))[0].d;
    expect(await at("2026-10-01 23:00")).toBe("2026-10-01");
    expect(await at("2026-10-02 01:30")).toBe("2026-10-01");
    expect(await at("2026-10-02 02:00")).toBeNull();
    expect(await at("2026-10-01 17:59")).toBeNull();
  });

  it("حد المعدل يغلق بعد العدد المسموح", async () => {
    const hits = [];
    for (let i = 0; i < 4; i++) hits.push(await value(SERVER, "select hit_rate_limit('t',3,3600)"));
    expect(hits).toEqual([true, true, true, false]);
  });
});
