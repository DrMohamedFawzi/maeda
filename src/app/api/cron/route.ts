import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/server";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** يستدعيها Vercel Cron يوميًا بالترويسة Authorization: Bearer CRON_SECRET */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 });
  }
  const { data, error } = await adminClient().rpc("run_maintenance");
  if (error) { console.error("run_maintenance", error); return NextResponse.json({ error: { code: "UNKNOWN" } }, { status: 500 }); }
  return NextResponse.json(data);
}
