import { NextResponse } from "next/server";
import { database } from "@/lib/local/database";
import { isLocal } from "@/lib/local/protocol";

export const dynamic = "force-dynamic";

/** حالة القاعدة للتشخيص: تصنيف عام للخطأ دون مسارات أو تفاصيل. الرد 200 دائمًا كي تقرأه أدوات الفحص. */
export async function GET() {
  const memoryMb = Math.round(process.memoryUsage.rss() / 1_048_576);
  const base = { app: "ok", mode: !isLocal ? "supabase" : process.env.DATABASE_URL ? "postgres" : "embedded", memoryMb };
  const reply = (body: object) => NextResponse.json({ ...base, ...body }, { headers: { "Cache-Control": "no-store" } });
  if (!isLocal) return reply({ database: "external" });
  try {
    const db = await database();
    const [row] = await db.transaction((run) => run("select (select count(*) from public.restaurants)::int as restaurants"));
    return reply({ database: "ok", hasRestaurant: Number(row!.restaurants) > 0 });
  } catch (error) {
    const e = error as { name?: string; code?: string; message?: string };
    const text = `${e.code ?? ""} ${e.message ?? ""}`;
    const reason = /memory|allocat/i.test(text) ? "memory" : /EACCES|EPERM|EROFS|permission/i.test(text) ? "permission"
      : /ENOSPC|EDQUOT/.test(text) ? "disk" : /ENOENT|Cannot find/.test(text) ? "missing-file" : /ECONN|ETIMEDOUT|ENOTFOUND/.test(text) ? "connection" : "other";
    return reply({ database: "failed", reason, error: e.name ?? "Error", code: e.code ?? null });
  }
}
