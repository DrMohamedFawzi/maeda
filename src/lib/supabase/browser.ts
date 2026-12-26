import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAnonKey, supabaseUrl } from "../env";
import { localBrowserClient } from "../local/browser";
import { isLocal } from "../local/protocol";

export const browserClient = (): SupabaseClient =>
  isLocal ? (localBrowserClient() as unknown as SupabaseClient) : createBrowserClient(supabaseUrl(), supabaseAnonKey());

/** بالثواني، حين لا يعمل البث الفوري. */
export const POLL_SECONDS = isLocal ? 3 : 8;
