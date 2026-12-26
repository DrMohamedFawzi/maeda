import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "./lib/env";

const PRIVATE = /^\/(dashboard|onboarding|forbidden)(\/|$)/;

function policy(nonce?: string) {
  const api = new URL(supabaseUrl());
  const socket = `${api.protocol === "https:" ? "wss" : "ws"}://${api.host}`;
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  // الصفحات العامة مخزّنة (ISR) فلا يمكنها حمل nonce متغير؛ لوحة التشغيل تحمله.
  const script = nonce ? `'nonce-${nonce}' 'strict-dynamic'` : "'unsafe-inline'";
  return [
    "default-src 'self'", `script-src 'self' ${script}${dev}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api.origin}`, "font-src 'self' data:", `connect-src 'self' ${api.origin} ${socket}`,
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
  if (!data.user) {
    const url = new URL("/auth/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/|api/|icon|manifest|robots|sitemap).*)"] };
