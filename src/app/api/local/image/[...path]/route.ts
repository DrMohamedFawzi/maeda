import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { dataDir } from "@/lib/local/database";

const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
const TYPE: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };

export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  const kind = PATH.exec(path)?.[1];
  if (!kind) return new Response(null, { status: 404 });
  try {
    const body = await readFile(join(dataDir(), "images", path));
    return new Response(new Uint8Array(body), { headers: { "Content-Type": TYPE[kind]!, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response(null, { status: 404 }); }
}
