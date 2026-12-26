import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { isLocal } from "./local/protocol";
import { publicClient } from "./supabase/server";
import type { PublicMenu } from "./types";

export const menuTag = (slug: string) => `menu:${slug}`;

async function load(slug: string): Promise<PublicMenu | null> {
  const { data, error } = await publicClient(menuTag(slug)).rpc("get_public_menu", { p_slug: slug }, { get: true });
  if (error) throw new Error("get_public_menu", { cause: error });
  return data as PublicMenu | null;
}

export const getMenu = cache(async (slug: string): Promise<PublicMenu | null> => {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  // مع Supabase تخزّن Next طلب fetch بوسمه؛ محليًا لا يوجد fetch فنخزّن النتيجة بالوسم نفسه
  return isLocal ? unstable_cache(() => load(slug), ["menu", slug], { tags: [menuTag(slug)], revalidate: 3600 })() : load(slug);
});
