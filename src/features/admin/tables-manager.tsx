"use client";
import { Printer } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Empty, Input, Panel } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import { addTables, updateTable } from "./settings-actions";

type Table = { id: string; label: string; seats: number | null; is_active: boolean; qr: string };

export function TablesManager({ branchId, restaurant, tables, published }: { branchId: string; restaurant: string; tables: Table[]; published: boolean }) {
  const { busy, submit } = useSubmit();
  const [rotating, setRotating] = useState<Table | null>(null);
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const from = String(f.get("label")).trim();
    const count = Math.max(1, Math.min(60, Number(f.get("count")) || 1));
    // "5" مع عدد 3 يعطي 5 و6 و7، و"تراس 1" يعطي تراس 1 وتراس 2 وتراس 3
    const match = /^(.*?)(\d+)$/.exec(from);
    const labels = count === 1 ? [from] : Array.from({ length: count }, (_, i) => (match ? `${match[1]}${Number(match[2]) + i}` : `${from} ${i + 1}`));
    submit(() => addTables(branchId, labels.map((label) => ({ label, seats: f.get("seats") ? Number(f.get("seats")) : null }))), () => { toast(count === 1 ? "أُضيفت الطاولة" : `أُضيفت ${count} طاولات`); form.reset(); });
  };
  const active = tables.filter((t) => t.is_active);
  return (
    <>
      <Panel className="no-print mb-6" title="إضافة طاولات">
        <form onSubmit={add} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]">
          <Input id="label" label="اسم أول طاولة أو رقمها" required maxLength={20} placeholder="1" wrap="col-span-2 sm:col-span-1" />
          <Input id="count" label="العدد" type="number" min={1} max={60} defaultValue={1} />
          <Input id="seats" label="المقاعد" type="number" min={1} max={30} />
          <Button type="submit" busy={busy}>إضافة</Button>
        </form>
      </Panel>
      {!tables.length ? <Empty title="لا طاولات بعد"><p>أضف طاولاتك، ثم اطبع الرموز وضعها عليها.</p></Empty> : (
        <>
          <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-ink-soft">{active.length} طاولة مفعّلة{published ? "" : ". الرموز لا تعمل قبل نشر القائمة."}</p><Button variant="dark" disabled={!active.length} onClick={() => window.print()}><Printer size={18} /> طباعة الرموز أو حفظها PDF</Button></div>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 print:grid-cols-2 print:gap-8">
            {tables.map((t) => (
              <li key={t.id} className={`break-inside-avoid rounded-md border border-line bg-surface p-4 text-center print:border-ink ${t.is_active ? "" : "opacity-60 print:hidden"}`}>
                <p className="text-sm text-ink-soft print:text-lg print:text-ink">{restaurant}</p>
                {/* SVG مولّد في الخادم من رابط الطاولة فقط */}
                <div role="img" aria-label={`رمز QR للطاولة ${t.label}`} className="mx-auto my-2 max-w-44 print:max-w-60" dangerouslySetInnerHTML={{ __html: t.qr }} />
                <p className="text-xl font-bold print:text-3xl">طاولة {t.label}</p>
                <p className="hidden text-lg print:block">امسح الرمز واطلب من جوالك</p>
                <div className="no-print mt-2 flex flex-wrap justify-center gap-1">
                  <Button variant="ghost" disabled={busy} onClick={() => submit(() => updateTable(branchId, t.id, { is_active: !t.is_active }))}>{t.is_active ? "إيقاف" : "تفعيل"}</Button>
                  <Button variant="ghost" onClick={() => setRotating(t)}>رمز جديد</Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {rotating && <Dialog title={`رمز جديد للطاولة ${rotating.label}؟`} onClose={() => setRotating(null)} footer={<><Button busy={busy} onClick={() => submit(() => updateTable(branchId, rotating.id, { rotate: true }), () => { toast("صدر رمز جديد. اطبعه وبدّل القديم."); setRotating(null); })}>إصدار رمز جديد</Button><Button variant="ghost" onClick={() => setRotating(null)}>تراجع</Button></>}><p>الرمز المطبوع حاليًا يتوقف فورًا. استخدم هذا إن انتشر الرمز ووصلتك طلبات وهمية.</p></Dialog>}
    </>
  );
}
