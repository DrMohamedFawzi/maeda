"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { done, failed, type Result } from "@/lib/action";
import { appUrl } from "@/lib/env";
import { appError, toAppError } from "@/lib/errors";
import { safeNext } from "@/lib/safe-next";
import { adminClient, userClient } from "@/lib/supabase/server";
import { email, fieldErrors, password, token } from "@/lib/validators";

const INVALID = "راجع الحقول المعلّمة.";

/** الدخول يمر من خادمنا، فيرى Supabase عنوانًا واحدًا للجميع. لذلك نحد المحاولات هنا لكل بريد ولكل جهاز. */
async function throttled(kind: string, address: string) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const digest = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
  const db = adminClient();
  const checks = await Promise.all([
    db.rpc("hit_rate_limit", { p_key: `${kind}:e:${digest(address)}`, p_max: 10, p_seconds: 900 }),
    db.rpc("hit_rate_limit", { p_key: `${kind}:i:${digest(ip)}`, p_max: 40, p_seconds: 900 }),
  ]);
  return checks.some((c) => c.error || c.data === false);
}

export async function signIn(input: unknown, next: string): Promise<Result> {
  const parsed = z.object({ email, password: z.string().min(1, "أدخل كلمة المرور").max(72) }).safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  if (await throttled("login", parsed.data.email)) return failed(appError("RATE_LIMITED"));
  const { error } = await (await userClient()).auth.signInWithPassword(parsed.data);
  if (error) return failed(error.code === "email_not_confirmed" ? "أكّد بريدك أولًا من الرسالة التي وصلتك." : "البريد أو كلمة المرور غير صحيحة.");
  redirect(safeNext(next));
}

export async function signUp(input: unknown, next: string): Promise<Result> {
  const parsed = z.object({ full_name: z.string().trim().min(2, "أدخل اسمك").max(80), email, password }).safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  if (await throttled("signup", parsed.data.email)) return failed(appError("RATE_LIMITED"));
  const { data, error } = await (await userClient()).auth.signUp({
    email: parsed.data.email, password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name }, emailRedirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}` },
  });
  if (error?.code === "weak_password") return failed(INVALID, { password: "كلمة مرور ضعيفة أو مسرّبة. اختر غيرها." });
  if (error?.code === "email_in_use") return failed(INVALID, { email: "هذا البريد مسجل. ادخل بكلمة المرور." });
  // لا نكشف أن البريد مسجل مسبقًا
  if (error && error.code !== "user_already_exists") return failed("تعذر إنشاء الحساب. حاول بعد قليل.");
  if (data?.session) redirect(safeNext(next));
  return done(undefined);
}

export async function requestReset(input: unknown): Promise<Result> {
  const parsed = z.object({ email }).safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  if (await throttled("reset", parsed.data.email)) return failed(appError("RATE_LIMITED"));
  const { error } = await (await userClient()).auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${appUrl()}/auth/callback?next=/auth/reset-password` });
  if (error?.code === "unavailable") return failed("الاستعادة بالبريد غير مفعّلة على هذا الموقع بعد. تواصل مع المسؤول.");
  return done(undefined);
}

export async function resetPassword(input: unknown): Promise<Result> {
  const parsed = z.object({ password }).safeParse(input);
  if (!parsed.success) return failed(INVALID, fieldErrors(parsed.error));
  const supabase = await userClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return failed("انتهت صلاحية رابط الاستعادة. اطلب رابطًا جديدًا.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return failed(error.code === "same_password" ? "اختر كلمة مرور مختلفة عن السابقة." : "تعذر حفظ كلمة المرور. جرّب كلمة أقوى.");
  await supabase.auth.signOut({ scope: "others" });
  redirect("/dashboard");
}

export async function googleUrl(next: string): Promise<Result<string>> {
  const { data, error } = await (await userClient()).auth.signInWithOAuth({
    provider: "google", options: { redirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`, skipBrowserRedirect: true },
  });
  return error || !data.url ? failed("تعذر الدخول بحساب Google.") : done(data.url);
}

export async function signOut() {
  await (await userClient()).auth.signOut({ scope: "local" });
  redirect("/auth/login");
}

export async function acceptInvite(value: string): Promise<Result> {
  if (!token.safeParse(value).success) return failed(appError("INVITE_INVALID"));
  const { error } = await (await userClient()).rpc("accept_invitation", { p_token: value });
  if (error) return failed(toAppError(error));
  redirect("/dashboard");
}
