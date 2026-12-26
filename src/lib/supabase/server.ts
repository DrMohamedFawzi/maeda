import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseAnonKey, supabaseUrl } from "../env";
import { localAdminClient, localPublicClient, localUserClient } from "../local/auth";
import { isLocal } from "../local/protocol";

// بلا NEXT_PUBLIC_SUPABASE_URL يعمل المشروع على قاعدة محلية بالواجهة نفسها
const local = (client: unknown) => client as SupabaseClient;

/** بهوية المستخدم الحالي: كل استعلام يمر على RLS. */
export async function userClient(): Promise<SupabaseClient> {
  if (isLocal) return local(localUserClient());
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
export const publicClient = (tag?: string): SupabaseClient => isLocal ? local(localPublicClient()) :
  createClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, tag ? { ...init, next: { tags: [tag], revalidate: 3600 } } : { ...init, cache: "no-store" }) },
  });

/** يتجاوز RLS. مسموح في ثلاثة أماكن: طلب الزبون، وحد محاولات الدخول، والصيانة اليومية. */
export function adminClient(): SupabaseClient {
  if (isLocal) return local(localAdminClient());
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("المتغير SUPABASE_SERVICE_ROLE_KEY غير موجود.");
  return createClient(supabaseUrl(), key, { auth: { persistSession: false, autoRefreshToken: false } });
}
