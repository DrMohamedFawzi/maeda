"use client";
import Image from "next/image";
import { useState } from "react";
import { Button, Textarea, cx } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { imageUrl } from "@/lib/env";
import { money } from "@/lib/money";
import type { MenuGroup, MenuItem } from "@/lib/types";
import { Quantity } from "./quantity";

const rule = (g: MenuGroup) =>
  g.min === g.max ? (g.min === 1 ? "اختر واحدًا" : `اختر ${g.min}`) : g.min > 0 ? `من ${g.min} إلى ${g.max}` : g.max === 1 ? "اختياري" : `اختياري، حتى ${g.max}`;

/** يُستخدم في قائمة الزبون وفي الطلب اليدوي عند الكاشير. */
export function ItemSheet({ item, price, currency, onClose, onAdd, blocked }: {
  item: MenuItem; price: number; currency: string; blocked?: string; onClose: () => void;
  onAdd: (line: { itemId: string; optionIds: string[]; quantity: number; note: string }) => void;
}) {
  const [chosen, setChosen] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(item.groups.map((g) => [g.id, g.min === 1 && g.max === 1 && g.options[0] ? [g.options[0].id] : []])));
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const ids = Object.values(chosen).flat();
  const extra = item.groups.flatMap((g) => g.options).filter((o) => ids.includes(o.id)).reduce((s, o) => s + o.price, 0);
  const missing = item.groups.find((g) => (chosen[g.id]?.length ?? 0) < g.min);

  const pick = (g: MenuGroup, id: string) => setChosen((all) => {
    const now = all[g.id] ?? [];
    if (g.max === 1) return { ...all, [g.id]: now.includes(id) && g.min === 0 ? [] : [id] };
    return { ...all, [g.id]: now.includes(id) ? now.filter((x) => x !== id) : now.length < g.max ? [...now, id] : now };
  });

  return (
    <Dialog title={item.name} onClose={onClose} footer={
      <>
        <Quantity value={quantity} onChange={setQuantity} name={item.name} />
        <Button className="flex-1 whitespace-nowrap" disabled={!!blocked} onClick={() => {
          setTried(true);
          if (missing) { document.getElementById(`g-${missing.id}`)?.scrollIntoView({ block: "center" }); return; }
          onAdd({ itemId: item.id, optionIds: ids, quantity, note: note.trim() });
          onClose();
        }}>
          {blocked ?? <>أضف <span aria-live="polite">{money((price + extra) * quantity, currency)}</span></>}
        </Button>
      </>
    }>
      {item.image_path && <Image src={imageUrl(item.image_path)} alt="" width={640} height={480} className="mb-4 aspect-[4/3] w-full rounded-md object-cover" />}
      {item.description && <p className="text-ink-soft">{item.description}</p>}
      {item.calories !== null && <p className="mt-1 text-sm text-ink-soft">{item.calories} سعرة</p>}

      {item.groups.map((g) => {
        const single = g.max === 1;
        const bad = tried && missing?.id === g.id;
        return (
          <fieldset key={g.id} id={`g-${g.id}`} className="mt-6">
            <legend className="flex w-full items-baseline justify-between gap-4 font-semibold">
              {g.name}
              <span className={cx("text-sm font-normal", bad ? "font-medium text-danger" : "text-ink-soft")}>{rule(g)}</span>
            </legend>
            <div className="mt-2 divide-y divide-line border-y border-line">
              {g.options.map((o) => {
                const on = chosen[g.id]?.includes(o.id) ?? false;
                return (
                  <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 has-disabled:opacity-50">
                    <input type={single && g.min === 1 ? "radio" : "checkbox"} name={`g-${g.id}`} checked={on} onChange={() => pick(g, o.id)}
                      disabled={!single && !on && (chosen[g.id]?.length ?? 0) >= g.max} className="size-5 accent-brand" />
                    <span className="flex-1">{o.name}</span>
                    {o.price > 0 && <span className="text-ink-soft">+{money(o.price, currency)}</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      <Textarea id="item-note" label="ملاحظة للمطبخ" placeholder="مثال: بدون بصل" maxLength={200} rows={2} wrap="mt-6" value={note} onChange={(e) => setNote(e.target.value)} />
    </Dialog>
  );
}
