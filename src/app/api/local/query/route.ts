import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { currentActor } from "@/lib/local/auth";
import { execute } from "@/lib/local/execute";
import { refuse, sameOrigin } from "@/lib/local/guard";
import { isLocal, type Query } from "@/lib/local/protocol";

// من المتصفح: قراءة ودوال فقط. الكتابة المباشرة على الجداول تبقى داخل Server Actions.
const input = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("rpc"), name: z.string().max(64), args: z.record(z.string(), z.unknown()) }),
  z.object({
    kind: z.literal("table"), table: z.string().max(64), action: z.literal("select"), columns: z.string().max(1000),
    filters: z.array(z.object({ column: z.string().max(64), op: z.enum(["eq", "is", "in", "ilike"]), value: z.unknown() })).max(10),
    order: z.array(z.object({ column: z.string().max(64), ascending: z.boolean() })).max(4),
    limit: z.number().int().min(0).max(500).optional(), offset: z.number().int().min(0).optional(), count: z.boolean().optional(), head: z.boolean().optional(),
  }),
]);

export async function POST(request: NextRequest) {
  if (!isLocal) return refuse(404, "NOT_FOUND");
  if (!sameOrigin(request)) return refuse(403, "FORBIDDEN");
  const raw = await request.text();
  let json: unknown;
  try { json = raw.length <= 64_000 ? JSON.parse(raw) : null; } catch { json = null; }
  const parsed = input.safeParse(json);
  if (!parsed.success) return refuse(400, "BAD_REQUEST");
  return NextResponse.json(await execute(await currentActor(), parsed.data as Query), { headers: { "Cache-Control": "no-store" } });
}
