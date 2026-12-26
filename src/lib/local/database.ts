import "server-only";
import { randomBytes } from "node:crypto";
import { accessSync, constants, cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export type Run = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
type Driver = { transaction: <T>(work: (run: Run) => Promise<T>) => Promise<T>; script: (sql: string) => Promise<void> };

// نسخة واحدة في العملية كلها: القاعدة المدمجة لا تُفتح مرتين على المجلد نفسه
const store = globalThis as typeof globalThis & { maedaDb?: Promise<Driver>; maedaSecret?: string; maedaDir?: string };

/** ضعه خارج مجلد النشر كي لا تُمسح البيانات مع كل إصدار. */
export function dataDir(): string {
  if (process.env.DATA_DIR) return resolve(/* turbopackIgnore: true */ process.env.DATA_DIR);
  return (store.maedaDir ??= writable(resolve(/* turbopackIgnore: true */ ".data")));
}
/** بعض الاستضافات تجعل مجلد الموقع للقراءة فقط. */
function writable(dir: string) {
  try {
    mkdirSync(dir, { recursive: true });
    accessSync(dir, constants.W_OK);
    return dir;
  } catch {
    const fallback = join(tmpdir(), `maeda-data-${process.getuid?.() ?? 0}`);
    mkdirSync(fallback, { recursive: true, mode: 0o700 });
    console.warn(`مجلد الموقع للقراءة فقط، والبيانات مؤقتة في ${fallback}. اضبط DATA_DIR لحفظها.`);
    return fallback;
  }
}

async function embedded(): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  mkdirSync(dataDir(), { recursive: true });
  const folder = join(dataDir(), "database");
  const template = join(/* turbopackIgnore: true */ process.cwd(), ".database-template");
  if (!existsSync(folder) && existsSync(template)) cpSync(template, folder, { recursive: true });
  const db = new PGlite(folder);
  await db.waitReady;
  return {
    transaction: (work) => db.transaction((tx) => work(async (sql, params) => (await tx.query<Record<string, unknown>>(sql, params)).rows)) as never,
    script: async (sql) => { await db.transaction(async (tx) => { await tx.exec(sql); }); },
  };
}

async function external(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 10 });
  pool.on("error", (error) => console.error("pg pool", error));
  const transaction: Driver["transaction"] = async (work) => {
    const client = await pool.connect();
    try {
      await client.query("begin");
      const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally { client.release(); }
  };
  return { transaction, script: (sql) => transaction(async (run) => { await run(sql); }) };
}

async function open(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  if (url && !/^postgres(ql)?:\/\//.test(url)) throw new Error("DATABASE_URL يجب أن يكون رابط PostgreSQL. لا يدعم المشروع MySQL.");
  const db = url ? await external(url) : await embedded();
  const root = join(/* turbopackIgnore: true */ process.cwd(), "supabase");
  await db.script("create table if not exists public.app_migrations (name text primary key, applied_at timestamptz not null default now()); alter table public.app_migrations enable row level security;");
  const applied = new Set((await db.transaction((run) => run("select name from public.app_migrations"))).map((r) => r.name));
  const files = ["local/bootstrap.sql", ...readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort().map((f) => `migrations/${f}`), "local/finish.sql"];
  for (const file of files) {
    if (applied.has(file)) continue;
    await db.script(`${readFileSync(join(root, file), "utf8")}\n;insert into public.app_migrations (name) values ('${file.replace(/'/g, "''")}');`);
  }
  const { seedDemo } = await import("./demo");
  await db.transaction(seedDemo);
  return db;
}

export function database() {
  store.maedaDb ??= open().catch((error) => { store.maedaDb = undefined; throw error; });
  return store.maedaDb;
}
export const processSecret = () => (store.maedaSecret ??= randomBytes(32).toString("hex"));
