// يهيئ القاعدة المدمجة أثناء البناء، لأن إنشاءها أول مرة يحتاج ذاكرة ضعف تشغيلها.
// فشله لا يوقف البناء: الموقع ينشئها عند أول زيارة.
import { rmSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const target = ".database-template";
if (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.DATABASE_URL) process.exit(0);
rmSync(target, { recursive: true, force: true });
try {
  const db = new PGlite(target);
  await db.query("checkpoint");
  await db.close();
  console.log("جُهّزت القاعدة المدمجة.");
} catch (error) {
  rmSync(target, { recursive: true, force: true });
  console.warn("تعذر تجهيز القاعدة أثناء البناء:", error?.message);
}
process.exit(0);
