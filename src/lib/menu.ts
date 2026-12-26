import "server-only";
import { cache } from "react";
import { publicClient } from "./supabase/server";
import type { PublicMenu } from "./types";

export const menuTag = (slug: string) => `menu:${slug}`;

export const getMenu = cache(async (slug: string): Promise<PublicMenu | null> => {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const { data, error } = await publicClient(menuTag(slug)).rpc("get_public_menu", { p_slug: slug }, { get: true });
  if (error) throw new Error("get_public_menu", { cause: error });
  return data as PublicMenu | null;
});
