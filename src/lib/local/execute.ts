import "server-only";
import { database, type Run } from "./database";
import type { Query, Reply, TableQuery } from "./protocol";

export type Actor = { role: "anon" | "authenticated" | "server"; userId?: string };

const NAME = /^[a-z_][a-z0-9_]*$/;
const quote = (name: string) => {
  if (!NAME.test(name)) throw Object.assign(new Error("invalid identifier"), { code: "42601" });
  return `"${name}"`;
};

// العلاقات التي تستخدمها الشاشات. ما ليس هنا يُرفض.
const RELATIONS: Record<string, { table: string; on: [local: string, foreign: string]; many: boolean }> = {
  "restaurant_members.restaurants": { table: "restaurants", on: ["restaurant_id", "id"], many: false },
  "menu_items.item_modifier_groups": { table: "item_modifier_groups", on: ["id", "item_id"], many: true },
  "item_modifier_groups.modifier_groups": { table: "modifier_groups", on: ["group_id", "id"], many: false },
  "modifier_groups.modifier_options": { table: "modifier_options", on: ["id", "group_id"], many: true },
  "orders.order_items": { table: "order_items", on: ["id", "order_id"], many: true },
  "orders.order_events": { table: "order_events", on: ["id", "order_id"], many: true },
};

/** يقسم "a,b(c,d)" عند الفواصل الخارجية فقط. */
function split(columns: string): string[] {
  const parts: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i <= columns.length; i++) {
    const c = columns[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (i === columns.length || (c === "," && depth === 0)) { parts.push(columns.slice(start, i).trim()); start = i + 1; }
  }
  return parts.filter(Boolean);
}

let aliasCount = 0;
function projection(table: string, alias: string, columns: string): string {
  return split(columns).map((part) => {
    const embed = /^(?:([a-z_]+):)?([a-z_]+)\((.*)\)$/s.exec(part);
    if (!embed) return part === "*" ? `${alias}.*` : `${alias}.${quote(part)}`;
    const [, as, target, inner] = embed as unknown as [string, string | undefined, string, string];
    const relation = RELATIONS[`${table}.${target}`];
    if (!relation) throw Object.assign(new Error("unknown relation"), { code: "PGRST200" });
    const a = `r${(aliasCount = (aliasCount + 1) % 1_000_000)}`;
    const row = `select ${projection(relation.table, a, inner)} from public.${quote(relation.table)} ${a} where ${a}.${quote(relation.on[1])} = ${alias}.${quote(relation.on[0])}`;
    return `(${relation.many ? `select coalesce(json_agg(row_to_json(x)), '[]') from (${row}) x` : `select row_to_json(x) from (${row}) x`}) as ${quote(as ?? target)}`;
  }).join(", ");
}

const text = (v: unknown): string | null => (v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v));
const literal = (list: unknown[]) => `{${list.map((v) => (v === null ? "NULL" : `"${String(v).replace(/(["\\])/g, "\\$1")}"`)).join(",")}}`;

async function types(run: Run, table: string) {
  const rows = await run(`select a.attname as name, format_type(a.atttypid, null) as type from pg_attribute a
    where a.attrelid = to_regclass($1) and a.attnum > 0 and not a.attisdropped`, [`public.${quote(table)}`]);
  if (!rows.length) throw Object.assign(new Error("relation does not exist"), { code: "42P01" });
  return new Map(rows.map((r) => [r.name as string, r.type as string]));
}

async function table(run: Run, q: TableQuery, prepare: () => Promise<void>): Promise<Reply> {
  const known = await types(run, q.table);
  await prepare();
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;
  const where = q.filters.map((f) => {
    const column = `t.${quote(f.column)}`, type = known.get(f.column);
    if (!type) throw Object.assign(new Error("column does not exist"), { code: "42703" });
    if (f.op === "is") return `${column} is null`;
    if (f.op === "in") return `${column} = any (${bind(literal(f.value as unknown[]))}::text::${type}[])`;
    if (f.op === "ilike") return `${column} ilike ${bind(text(f.value))}::text`;
    return `${column} = ${bind(text(f.value))}::text::${type}`;
  });
  const filter = where.length ? ` where ${where.join(" and ")}` : "";
  const target = `public.${quote(q.table)}`;

  if (q.action === "insert") {
    const rows = Array.isArray(q.body) ? q.body : [q.body];
    const columns = [...new Set(rows.flatMap((r) => Object.keys(JSON.parse(JSON.stringify(r)))))].map(quote).join(", ");
    await run(`insert into ${target} (${columns}) select ${columns} from jsonb_populate_recordset(null::${target}, $1::text::jsonb)`, [JSON.stringify(rows)]);
    return { data: null, error: null, count: null };
  }
  if (q.action === "update") {
    const body = bind(JSON.stringify(q.body));
    const set = Object.keys(JSON.parse(JSON.stringify(q.body))).map((c) => `${quote(c)} = b.${quote(c)}`).join(", ");
    await run(`update ${target} t set ${set} from jsonb_populate_record(null::${target}, ${body}::text::jsonb) b${filter}`, params);
    return { data: null, error: null, count: null };
  }
  if (q.action === "delete") {
    await run(`delete from ${target} t${filter}`, params);
    return { data: null, error: null, count: null };
  }

  let count: number | null = null;
  if (q.count) count = Number((await run(`select count(*) as n from ${target} t${filter}`, params))[0]!.n);
  if (q.head) return { data: null, error: null, count };
  const order = q.order.length ? ` order by ${q.order.map((o) => `t.${quote(o.column)} ${o.ascending ? "asc" : "desc"}`).join(", ")}` : "";
  const page = `${q.limit === undefined ? "" : ` limit ${Math.trunc(q.limit)}`}${q.offset ? ` offset ${Math.trunc(q.offset)}` : ""}`;
  const [row] = await run(`select coalesce(json_agg(row_to_json(x)), '[]')::text as j from (select ${projection(q.table, "t", q.columns)} from ${target} t${filter}${order}${page}) x`, params);
  return { data: JSON.parse(row!.j as string), error: null, count };
}

async function rpc(run: Run, name: string, args: Record<string, unknown>, prepare: () => Promise<void>): Promise<Reply> {
  const [fn] = await run(`select p.proretset as many, p.prorettype = 'void'::regtype as nothing,
      coalesce((select json_object_agg(p.proargnames[i], format_type(p.proargtypes[i - 1], null)) from generate_series(1, p.pronargs) i), '{}')::text as args
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [name]);
  if (!fn) throw Object.assign(new Error("function does not exist"), { code: "PGRST202" });
  const signature = JSON.parse(fn.args as string) as Record<string, string>;
  await prepare();
  const given = Object.entries(args).filter(([, v]) => v !== undefined);
  const params = given.map(([k, v]) => (signature[k]?.endsWith("[]") && Array.isArray(v) ? literal(v) : signature[k] === "jsonb" ? (v === null ? null : JSON.stringify(v)) : text(v)));
  const list = given.map(([k], i) => {
    if (!signature[k]) throw Object.assign(new Error("unknown argument"), { code: "PGRST202" });
    return `${quote(k)} => $${i + 1}::text::${signature[k]}`;
  }).join(", ");
  const call = `public.${quote(name)}(${list})`;
  if (fn.nothing) { await run(`select ${call}`, params); return { data: null, error: null, count: null }; }
  const [row] = await run(fn.many ? `select coalesce(json_agg(row_to_json(x)), '[]')::text as j from ${call} x` : `select to_json(${call})::text as j`, params);
  return { data: row!.j === null ? null : JSON.parse(row!.j as string), error: null, count: null };
}

/** ينفذ بدور المستخدم داخل PostgreSQL، فتسري RLS والمنح نفسها التي تسري على Supabase. */
export async function execute(actor: Actor, query: Query): Promise<Reply> {
  try {
    const db = await database();
    return await db.transaction(async (run) => {
      // أسماء الأنواع تُقرأ من الفهرس قبل التحول إلى دور المستخدم
      const prepare = async () => {
        await run("select set_config('request.jwt.claims', $1::text, true)", [actor.userId ? JSON.stringify({ sub: actor.userId }) : ""]);
        if (actor.role !== "server") await run(`set local role ${actor.role === "authenticated" ? "authenticated" : "anon"}`);
      };
      return query.kind === "rpc" ? rpc(run, query.name, query.args, prepare) : table(run, query, prepare);
    });
  } catch (error) {
    const e = error as { code?: string; message?: string; detail?: string };
    if (!e.code) console.error("local database", error);
    return { data: null, error: { code: e.code ?? "UNKNOWN", message: e.message ?? "", details: e.detail ?? null }, count: null };
  }
}
