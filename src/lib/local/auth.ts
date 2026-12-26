import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { cache } from "react";
import { appUrl } from "../env";
import { database, type Run } from "./database";
import { execute, type Actor } from "./execute";
import { queries } from "./builder";

export const SESSION_COOKIE = "maeda_session";
const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt, 64)).toString("hex")}`;
}
async function matches(password: string, stored: string) {
  const [salt = "", hash = ""] = stored.split(":");
  const expected = Buffer.from(hash, "hex");
  const actual = await derive(password, Buffer.from(salt, "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
// يُقارن به حين لا يوجد الحساب، كي لا يكشف زمن الرد أي بريد مسجل
const NOBODY = `${"0".repeat(32)}:${"0".repeat(128)}`;

type User = { id: string; email: string; user_metadata: Record<string, unknown> };
const sql = async <T,>(work: (run: Run) => Promise<T>) => (await database()).transaction(work);
const fail = (code: string) => ({ data: { user: null, session: null, url: null }, error: { code, message: code } });

export const localUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const [u] = await sql((run) => run(
    "select u.id::text as id, u.email, u.raw_user_meta_data::text as meta from auth.sessions s join auth.users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()", [sha(token)]));
  return u ? { id: u.id as string, email: u.email as string, user_metadata: JSON.parse(u.meta as string) } : null;
});

async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await sql(async (run) => {
    await run("delete from auth.sessions where expires_at < now()");
    await run("insert into auth.sessions (token_hash, user_id) values ($1, $2::uuid)", [sha(token), userId]);
  });
  (await cookies()).set(SESSION_COOKIE, token, { path: "/", httpOnly: true, sameSite: "lax", secure: appUrl().startsWith("https:"), maxAge: 2_592_000 });
}

const auth = {
  getUser: async () => ({ data: { user: await localUser() }, error: null }),
  signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
    const [u] = await sql((run) => run("select id::text as id, password_hash from auth.users where email = $1", [email]));
    if (!(await matches(password, (u?.password_hash as string) ?? NOBODY)) || !u) return fail("invalid_credentials");
    await startSession(u.id as string);
    return { data: {}, error: null };
  },
  signUp: async ({ email, password, options }: { email: string; password: string; options?: { data?: unknown } }) => {
    const hash = await hashPassword(password);
    // لا بريد في هذا الوضع، فلا تأكيد له
    const [u] = await sql((run) => run(
      "insert into auth.users (email, password_hash, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3::text::jsonb) on conflict (email) do nothing returning id::text as id",
      [email, hash, JSON.stringify(options?.data ?? {})]));
    if (!u) return fail("email_in_use");
    await startSession(u.id as string);
    return { data: { session: true }, error: null };
  },
  updateUser: async ({ password }: { password: string }) => {
    const user = await localUser();
    if (!user) return fail("unauthenticated");
    const hash = await hashPassword(password);
    await sql((run) => run("update auth.users set password_hash = $1 where id = $2::uuid", [hash, user.id]));
    return { data: {}, error: null };
  },
  signOut: async ({ scope }: { scope: "local" | "others" }) => {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token && scope === "local") { await sql((run) => run("delete from auth.sessions where token_hash = $1", [sha(token)])); store.delete(SESSION_COOKIE); }
    if (token && scope === "others") await sql((run) => run("delete from auth.sessions where token_hash <> $1 and user_id = (select user_id from auth.sessions where token_hash = $1)", [sha(token)]));
    return { error: null };
  },
  resetPasswordForEmail: async () => fail("unavailable"),
  signInWithOAuth: async () => fail("unavailable"),
  exchangeCodeForSession: async () => fail("unavailable"),
  verifyOtp: async () => fail("unavailable"),
};

export async function currentActor(): Promise<Actor> {
  const user = await localUser();
  return user ? { role: "authenticated", userId: user.id } : { role: "anon" };
}
export const localUserClient = () => ({ ...queries(async (q) => execute(await currentActor(), q)), auth });
/** أثناء البناء لا تُفتح القاعدة: الصفحات العامة تُولَّد عند أول زيارة. */
export const localPublicClient = () => queries(async (q) => (process.env.NEXT_PHASE === "phase-production-build" ? { data: null, error: null, count: null } : execute({ role: "anon" }, q)));
export const localAdminClient = () => queries((q) => execute({ role: "server" }, q));
