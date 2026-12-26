"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Button, Spinner } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { imageUrl } from "@/lib/env";
import { browserClient } from "@/lib/supabase/browser";

/** يصغّر الصورة ويحوّلها WebP في المتصفح: ملف أخف، وتسقط بيانات الموقع المخفية في صور الجوال. */
async function toWebp(file: File, max: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/webp", 0.82));
}
const EXT: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

export function ImageUpload({ restaurantId, value, onChange, label, square }: { restaurantId: string; value: string | null; onChange: (path: string | null) => void; label: string; square?: boolean }) {
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15_000_000) { toast("اختر صورة JPG أو PNG أو WebP حتى 15 ميغابايت", true); return; }
    setBusy(true);
    try {
      const blob = await toWebp(file, square ? 512 : 1200);
      const path = `${restaurantId}/${crypto.randomUUID()}.${EXT[blob.type] ?? "png"}`;
      const { error } = await browserClient().storage.from("menu-images").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      onChange(path);
    } catch { toast("تعذر رفع الصورة. جرّب صورة أخرى أو تحقق من الاتصال.", true); }
    setBusy(false);
  }
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-1.5 flex items-center gap-4">
        <label className={`relative grid cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-line-strong bg-sand text-sm text-ink-soft has-focus-visible:outline-2 has-focus-visible:outline-brand ${square ? "size-24" : "aspect-[4/3] w-40"}`}>
          {value ? <Image src={imageUrl(value)} alt="" fill sizes="160px" className="object-cover" /> : busy ? <Spinner /> : <span className="grid justify-items-center gap-1"><ImagePlus size={20} />اختر صورة</span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="absolute inset-0 cursor-pointer opacity-0" aria-label={label} disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && <Button variant="ghost" onClick={() => onChange(null)}><Trash2 size={16} /> إزالة</Button>}
      </div>
    </div>
  );
}
