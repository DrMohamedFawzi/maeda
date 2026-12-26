"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MenuItem, PublicBranch, PublicMenu } from "@/lib/types";

export type CartLine = { key: string; itemId: string; optionIds: string[]; quantity: number; note: string };
type Visit = { branchId: string; table: { code: string; label: string } | null };
type Entry = { lines: CartLine[]; visit: Visit | null; orderKey: string };
type Store = { carts: Record<string, Entry>; patch: (slug: string, change: (e: Entry) => Partial<Entry>) => void };

const blank = (): Entry => ({ lines: [], visit: null, orderKey: crypto.randomUUID() });
const EMPTY: Entry = { lines: [], visit: null, orderKey: "" };

const useStore = create<Store>()(persist((set) => ({
  carts: {},
  patch: (slug, change) => set((s) => {
    const entry = s.carts[slug] ?? blank();
    return { carts: { ...s.carts, [slug]: { ...entry, ...change(entry) } } };
  }),
}), { name: "maeda-cart", storage: createJSONStorage(() => sessionStorage), partialize: (s) => ({ carts: s.carts }), skipHydration: true }));

export const hydrateCart = () => useStore.persist.rehydrate();

export function useCart(slug: string) {
  const entry = useStore((s) => s.carts[slug]) ?? EMPTY;
  const patch = useStore((s) => s.patch);
  // أي تغيير في السلة = محاولة طلب جديدة بمفتاح جديد؛ إعادة الإرسال دون تغيير تحتفظ بالمفتاح.
  const change = (fn: (lines: CartLine[]) => CartLine[]) => patch(slug, (e) => ({ lines: fn(e.lines), orderKey: crypto.randomUUID() }));
  return {
    ...entry,
    add: (line: Omit<CartLine, "key">) => change((lines) => {
      const key = [line.itemId, ...[...line.optionIds].sort(), line.note].join("|");
      const same = lines.find((l) => l.key === key);
      return same
        ? lines.map((l) => (l === same ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l))
        : [...lines, { ...line, key }];
    }),
    setQuantity: (key: string, quantity: number) =>
      change((lines) => (quantity < 1 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, quantity) } : l)))),
    keepOnly: (keys: Set<string>) => change((lines) => lines.filter((l) => keys.has(l.key))),
    setVisit: (visit: Visit) => patch(slug, () => ({ visit })),
    clear: () => patch(slug, () => ({ lines: [], orderKey: crypto.randomUUID() })),
  };
}

export const priceOf = (item: MenuItem, branch: PublicBranch) => branch.prices[item.id] ?? item.price;

/** يطابق السلة بالقائمة الحالية: ما حُذف أو تغيّرت خياراته يخرج في stale. */
export function resolveCart(lines: CartLine[], menu: PublicMenu, branch: PublicBranch, unavailable: string[] = []) {
  const items = new Map(menu.categories.flatMap((c) => c.items).map((i) => [i.id, i]));
  const good = [];
  const stale: CartLine[] = [];
  for (const line of lines) {
    const item = items.get(line.itemId);
    const options = item?.groups.flatMap((g) => g.options).filter((o) => line.optionIds.includes(o.id)) ?? [];
    if (!item || options.length !== line.optionIds.length || unavailable.includes(item.id)) { stale.push(line); continue; }
    const unit = priceOf(item, branch) + options.reduce((s, o) => s + o.price, 0);
    good.push({ ...line, item, options, unit, total: unit * line.quantity });
  }
  return { lines: good, stale, subtotal: good.reduce((s, l) => s + l.total, 0), count: good.reduce((s, l) => s + l.quantity, 0) };
}
export type ResolvedCart = ReturnType<typeof resolveCart>;
