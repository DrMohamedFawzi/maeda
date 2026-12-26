import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { appError, toAppError, type AppError } from "@/lib/errors";
import { adminClient } from "@/lib/supabase/server";
import { fieldErrors, publicOrder } from "@/lib/validators";

const MAX_BODY = 32_000;
const fail = (e: AppError, fields = {}) =>
  NextResponse.json({ error: { code: e.code, message: e.message, detail: e.detail, fields } }, { status: e.status });

/** بصمة لا يمكن عكسها: لا نخزن عنوان IP نفسه. */
function visitor(request: NextRequest) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(ip).digest("hex").slice(0, 24);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) return fail(appError("FORBIDDEN"));

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail({ code: "TOO_LARGE", status: 413, message: "الطلب كبير جدًا." });
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return fail({ code: "BAD_REQUEST", status: 400, message: "الطلب غير صالح." }); }
  const parsed = publicOrder.safeParse(json);
  if (!parsed.success) return fail({ code: "VALIDATION", status: 422, message: "راجع بيانات الطلب." }, fieldErrors(parsed.error));
  const order = parsed.data;

  const db = adminClient();
  // زبائن المطعم يتشاركون شبكة واحدة غالبًا، فحد الجهاز واسع وحد رقم الجوال ضيق.
  const limits: [string, number, number][] = [[`order:${visitor(request)}:${order.branch}`, 40, 300]];
  if (order.type === "pickup") limits.push([`phone:${order.phone}:${order.branch}`, 6, 3600]);
  for (const [key, max, seconds] of limits) {
    const { data: allowed, error } = await db.rpc("hit_rate_limit", { p_key: key, p_max: max, p_seconds: seconds });
    if (error) { console.error("hit_rate_limit", error); return fail(toAppError(error)); }
    if (!allowed) return fail(appError("RATE_LIMITED"));
  }

  const pickup = order.type === "pickup" ? order : null;
  const { data, error } = await db.rpc("create_public_order", {
    p_branch: order.branch, p_type: order.type, p_table_code: order.type === "dine_in" ? order.table : null,
    p_name: pickup?.name ?? null, p_phone: pickup?.phone ?? null, p_pickup_at: pickup?.pickup_at ?? null,
    p_items: order.items, p_note: order.note, p_key: order.key,
  });
  if (error) {
    const e = toAppError(error);
    if (e.status === 500) console.error("create_public_order", error);
    return fail(e);
  }
  return NextResponse.json(data, { status: 201 });
}
