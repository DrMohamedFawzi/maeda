import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { currentActor } from "@/lib/local/auth";
import { dataDir } from "@/lib/local/database";
import { execute } from "@/lib/local/execute";
import { refuse, sameOrigin } from "@/lib/local/guard";
import { isLocal } from "@/lib/local/protocol";

const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
const MAX = 3_145_728;
const signatures: Record<string, (b: Buffer) => boolean> = {
  webp: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
  png: (b) => b.toString("latin1", 1, 4) === "PNG",
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8,
};

export async function POST(request: NextRequest) {
  if (!isLocal) return refuse(404, "NOT_FOUND");
  if (!sameOrigin(request)) return refuse(403, "FORBIDDEN");
  const path = request.nextUrl.searchParams.get("path") ?? "";
  const kind = PATH.exec(path)?.[1];
  if (!kind || Number(request.headers.get("content-length") ?? 0) > MAX) return refuse(422, "INVALID");
  const actor = await currentActor();
  if (actor.role !== "authenticated") return refuse(401, "UNAUTHENTICATED");
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length > MAX || !signatures[kind]!(body)) return refuse(422, "INVALID");
  // الدالة نفسها التي تحمي التخزين في Supabase: مدير المطعم، وداخل مجلد مطعمه فقط
  const allowed = await execute(actor, { kind: "rpc", name: "can_upload_image", args: { p_name: path } });
  if (allowed.data !== true) return refuse(403, "FORBIDDEN");
  const file = join(dataDir(), "images", path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body, { flag: "wx" });
  return NextResponse.json({ data: { path }, error: null, count: null });
}
