import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseAnonKey, supabaseUrl } from "../env";

/** بهوية المستخدم الحالي: كل استعلام يمر على RLS. */
export async function userClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Component لا يكتب الكوكيز؛ proxy.ts يجدد الجلسة
        }
      },
    },
  });
}

/** بلا هوية، ومع ذاكرة Next المؤقتة عند تمرير tag. */
export const publicClient = (tag?: string) =>
  createClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, tag ? { ...init, next: { tags: [tag], revalidate: 3600 } } : { ...init, cache: "no-store" }) },
  });

/** يتجاوز RLS. مسموح في ثلاثة أماكن: طلب الزبون، وحد محاولات الدخول، والصيانة اليومية. */
export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("المتغير SUPABASE_SERVICE_ROLE_KEY غير موجود.");
  return createClient(supabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}
