import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "./lib/env";
import { isLocal } from "./lib/local/protocol";

const PRIVATE = /^\/(dashboard|onboarding|forbidden)(\/|$)/;

function policy(nonce?: string) {
  const api = isLocal ? null : new URL(supabaseUrl());
  const connect = api ? `${api.origin} ${api.protocol === "https:" ? "wss" : "ws"}://${api.host}` : "";
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  // الصفحات العامة مخزّنة (ISR) فلا يمكنها حمل nonce متغير؛ لوحة التشغيل تحمله.
  const script = nonce ? `'nonce-${nonce}' 'strict-dynamic'` : "'unsafe-inline'";
  return [
    "default-src 'self'", `script-src 'self' ${script}${dev}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api?.origin ?? ""}`, "font-src 'self' data:", `connect-src 'self' ${connect}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const isPrivate = PRIVATE.test(request.nextUrl.pathname);
  if (!isPrivate) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", policy());
    return response;
  }

  const csp = policy(btoa(crypto.randomUUID()));
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    return NextResponse.next({ request: { headers } });
  };
  let response = forward();

  const toLogin = () => {
    const url = new URL("/auth/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  };
  const seal = (sealed: NextResponse) => {
    sealed.headers.set("Content-Security-Policy", csp);
    sealed.headers.set("Cache-Control", "private, no-store");
    return sealed;
  };
  // محليًا: وجود الكوكي يكفي هنا، والصفحة نفسها تتحقق من الجلسة في القاعدة
  if (isLocal) return request.cookies.has("maeda_session") ? seal(response) : toLogin();

  const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = forward();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ? seal(response) : toLogin();
}

export const config = { matcher: ["/((?!_next/|api/|icon|manifest|robots|sitemap).*)"] };
