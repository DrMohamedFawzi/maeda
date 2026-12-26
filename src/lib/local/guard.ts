import "server-only";
import { NextResponse, type NextRequest } from "next/server";

/** المتصفح يرسل Origin مع كل POST؛ نرفض ما جاء من موقع آخر. */
export function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  if (!URL.canParse(origin)) return false;
  const host = new URL(origin).host;
  return host === request.headers.get("host") || host === request.headers.get("x-forwarded-host");
}
export const refuse = (status: number, code: string) => NextResponse.json({ data: null, count: null, error: { code, message: code, details: null } }, { status });
