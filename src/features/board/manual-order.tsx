"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Input, Panel, Select, Textarea, cx } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { priceOf, resolveCart, type CartLine } from "@/features/menu/cart";
import { CartLines, TotalRows } from "@/features/menu/cart-panel";
import { ItemSheet } from "@/features/menu/item-sheet";
import { money } from "@/lib/money";
import { normalizeArabic } from "@/lib/search";
import type { AppError } from "@/lib/errors";
import type { MenuItem, OrderType, PublicBranch, PublicMenu } from "@/lib/types";
import { rpc } from "./api";

export function ManualOrder({ menu, branch, unavailable, tables }: {
  menu: PublicMenu; branch: PublicBranch; unavailable: string[]; tables: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [type, setType] = useState<OrderType>(tables.length ? "dine_in" : "pickup");
  const [table, setTable] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const orderKey = useRef<string | null>(null);
  const cart = resolveCart(lines, menu, branch, unavailable);
  const needle = normalizeArabic(query);

  const add = (line: Omit<CartLine, "key">) => {
    orderKey.current = null;
    const key = [line.itemId, ...[...line.optionIds].sort(), line.note].join("|");
    setLines((all) => all.some((l) => l.key === key)
      ? all.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l)) : [...all, { ...line, key }]);
  };
  async function send() {
    if (type === "dine_in" && !table) { toast("اختر الطاولة", true); document.getElementById("table")?.focus(); return; }
    orderKey.current ??= crypto.randomUUID();
    setBusy(true);
    try {
      const order = await rpc<{ number: number }>("create_manual_order", {
        p_branch: branch.id, p_type: type, p_table: type === "dine_in" ? table : null, p_name: name, p_phone: phone.replace(/[^\d+]/g, ""),
        p_items: cart.lines.map((l) => ({ item_id: l.itemId, quantity: l.quantity, option_ids: l.optionIds, note: l.note })), p_note: note, p_key: orderKey.current,
      });
      toast(`أُرسل الطلب ${order.number} إلى المطبخ`);
      router.push(`/dashboard/${branch.id}/orders`);
    } catch (e) { toast((e as AppError).message ?? "انقطع الاتصال. أعد الإرسال، ولن يتكرر الطلب.", true); setBusy(false); }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <div>
        <div className="relative"><Search size={18} aria-hidden className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input type="search" aria-label="ابحث عن صنف" placeholder="ابحث عن صنف" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 w-full rounded-sm border border-line-strong bg-surface pe-3 ps-10" /></div>
        {menu.categories.map((c) => {
          const items = c.items.filter((i) => !needle || normalizeArabic(i.name).includes(needle));
          if (!items.length) return null;
          return (
            <section key={c.id} className="mt-6"><h2 className="text-lg">{c.name}</h2>
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {items.map((i) => {
                  const out = unavailable.includes(i.id);
                  return (
                    <li key={i.id}><button type="button" disabled={out} onClick={() => (i.groups.length ? setOpen(i) : add({ itemId: i.id, optionIds: [], quantity: 1, note: "" }))}
                      className="flex h-full min-h-20 w-full flex-col justify-between rounded-sm border border-line bg-surface p-3 text-start hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50">
                      <span className="font-medium leading-snug">{i.name}</span><span className="mt-1 text-sm text-ink-soft">{out ? "نفد" : money(priceOf(i, branch), menu.currency)}</span></button></li>
                  );
                })}
              </ul></section>
          );
        })}
      </div>

      <Panel title="الطلب" className="lg:sticky lg:top-6">
        <div role="radiogroup" aria-label="نوع الطلب" className="grid grid-cols-2 gap-2">
          {(["dine_in", "pickup"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} disabled={t === "dine_in" && !tables.length}
              className={cx("min-h-11 rounded-sm border font-medium disabled:opacity-50", type === t ? "border-brand bg-brand-soft text-brand" : "border-line-strong")}>{t === "dine_in" ? "طاولة" : "استلام"}</button>
          ))}
        </div>
        <div className="mt-4 grid gap-3">
          {type === "dine_in"
            ? <Select id="table" label="الطاولة" value={table} onChange={(e) => setTable(e.target.value)}><option value="" disabled>اختر الطاولة</option>{tables.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
            : <div className="grid grid-cols-2 gap-3"><Input id="name" label="الاسم (اختياري)" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /><Input id="phone" label="الجوال (اختياري)" type="tel" dir="ltr" value={phone} maxLength={16} onChange={(e) => setPhone(e.target.value)} /></div>}
        </div>
        <div className="mt-2">{cart.lines.length ? <CartLines cart={cart} currency={menu.currency} onQuantity={(key, n) => { orderKey.current = null; setLines((all) => (n < 1 ? all.filter((l) => l.key !== key) : all.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, n) } : l)))); }} /> : <p className="py-6 text-center text-ink-soft">اضغط على صنف لإضافته</p>}</div>
        <Textarea id="note" label="ملاحظة على الطلب" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} wrap="mb-4" />
        <TotalRows subtotal={cart.subtotal} branch={branch} currency={menu.currency} />
        <Button className="mt-4 w-full" busy={busy} disabled={!cart.lines.length} onClick={send}>أرسل إلى المطبخ</Button>
      </Panel>
      {open && <ItemSheet item={open} price={priceOf(open, branch)} currency={menu.currency} onClose={() => setOpen(null)} onAdd={add} />}
    </div>
  );
}
