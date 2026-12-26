"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge, Button, Input } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import type { AppError } from "@/lib/errors";
import { money, parseMoney, symbol, toInput } from "@/lib/money";
import { normalizeArabic } from "@/lib/search";
import { saveBranchPrice } from "@/features/admin/menu-actions";
import { rpc } from "./api";

export type AvailabilityRow = { id: string; name: string; category: string; price: number; override: number | null; available: boolean; until: string | null };

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

export function AvailabilityList({ branchId, currency, rows, canPrice }: { branchId: string; currency: string; rows: AvailabilityRow[]; canPrice: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [stopping, setStopping] = useState<AvailabilityRow | null>(null);
  const [pricing, setPricing] = useState<AvailabilityRow | null>(null);
  const needle = normalizeArabic(query);
  const shown = rows.filter((r) => !needle || normalizeArabic(r.name).includes(needle));
  const groups = [...new Set(shown.map((r) => r.category))];

  async function set(row: AvailabilityRow, available: boolean, hours?: number) {
    setBusy(row.id); setStopping(null);
    try {
      await rpc("set_item_availability", { p_branch: branchId, p_item: row.id, p_available: available, p_until: hours ? hoursFromNow(hours) : null });
      toast(available ? `عاد ${row.name} إلى القائمة` : `أُوقف ${row.name}`);
      router.refresh();
    } catch (e) { toast((e as AppError).message ?? "تعذر الحفظ", true); }
    setBusy("");
  }
  async function price(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("price")).trim();
    const value = text ? parseMoney(text, currency) : null;
    if (text && value === null) { toast("سعر غير صالح", true); return; }
    const row = pricing!;
    setBusy(row.id);
    const result = await saveBranchPrice(branchId, row.id, value);
    setBusy("");
    if (!result.ok) { toast(result.error, true); return; }
    toast("حُفظ سعر الفرع"); setPricing(null); router.refresh();
  }

  return (
    <>
      <input type="search" aria-label="ابحث عن صنف" placeholder="ابحث عن صنف" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 w-full max-w-md rounded-sm border border-line-strong bg-surface px-3" />
      {!shown.length && <p className="py-12 text-center text-ink-soft">لا أصناف مطابقة.</p>}
      {groups.map((g) => (
        <section key={g} className="mt-6"><h2 className="text-lg">{g}</h2>
          <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
            {shown.filter((r) => r.category === g).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="min-w-40 flex-1 font-medium">{r.name}{!r.available && <span className="ms-2"><Badge tone="bad">{r.until ? "متوقف مؤقتًا" : "نفد"}</Badge></span>}</span>
                {canPrice && <button type="button" onClick={() => setPricing(r)} className="min-h-11 rounded-sm px-2 text-sm text-ink-soft underline hover:text-ink">{money(r.override ?? r.price, currency)}{r.override !== null && "، سعر خاص"}</button>}
                <Button variant={r.available ? "outline" : "secondary"} busy={busy === r.id} onClick={() => (r.available ? setStopping(r) : void set(r, true))}>{r.available ? "إيقاف" : "إعادة للقائمة"}</Button>
              </li>
            ))}
          </ul></section>
      ))}
      {stopping && (
        <Dialog title={`إيقاف ${stopping.name}`} onClose={() => setStopping(null)}>
          <p className="text-ink-soft">يظهر للزبائن «نفد» ولا يمكن طلبه.</p>
          <div className="mt-4 grid gap-2">
            <Button variant="outline" onClick={() => void set(stopping, false, 1)}>لساعة واحدة</Button>
            <Button variant="outline" onClick={() => void set(stopping, false, 12)}>لبقية اليوم، 12 ساعة</Button>
            <Button variant="outline" onClick={() => void set(stopping, false)}>حتى أعيده بنفسي</Button>
          </div>
        </Dialog>
      )}
      {pricing && (
        <Dialog title={`سعر ${pricing.name} في هذا الفرع`} onClose={() => setPricing(null)}>
          <form onSubmit={price} className="grid gap-4">
            <Input id="price" label={`السعر (${symbol(currency)})`} inputMode="decimal" autoComplete="off" defaultValue={pricing.override !== null ? toInput(pricing.override, currency) : ""} hint={`اتركه فارغًا لاستخدام السعر العام ${money(pricing.price, currency)}.`} />
            <Button type="submit" busy={busy === pricing.id}>حفظ</Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
