import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { userClient } from "@/lib/supabase/server";

/** يقبل صيغتي Supabase: code بعد OAuth أو تأكيد من الجهاز نفسه، وtoken_hash في قوالب البريد. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const supabase = await userClient();
  const code = q.get("code");
  const hash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const { error } = code ? await supabase.auth.exchangeCodeForSession(code)
    : hash && type ? await supabase.auth.verifyOtp({ token_hash: hash, type })
    : { error: new Error("missing") };
  return NextResponse.redirect(`${appUrl()}${error ? `/auth/login?error=link&next=${encodeURIComponent(next)}` : next}`);
}
