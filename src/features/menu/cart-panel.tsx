"use client";
import { ButtonLink } from "@/components/ui";
import { money, totals } from "@/lib/money";
import type { PublicBranch } from "@/lib/types";
import type { ResolvedCart } from "./cart";
import { Quantity } from "./quantity";

export function CartLines({ cart, currency, onQuantity }: { cart: ResolvedCart; currency: string; onQuantity: (key: string, n: number) => void }) {
  return (
    <ul className="divide-y divide-line">
      {cart.lines.map((l) => (
        <li key={l.key} className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 py-3">
          <div className="min-w-0">
            <p className="font-medium">{l.item.name}</p>
            {l.options.length > 0 && <p className="text-sm text-ink-soft">{l.options.map((o) => o.name).join("، ")}</p>}
            {l.note && <p className="text-sm text-amber-ink">{l.note}</p>}
          </div>
          <p className="font-medium">{money(l.total, currency)}</p>
          <Quantity value={l.quantity} name={l.item.name} removable onChange={(n) => onQuantity(l.key, n)} />
        </li>
      ))}
    </ul>
  );
}

export function TotalRows({ subtotal, branch, currency }: { subtotal: number; branch: Pick<PublicBranch, "tax_rate" | "prices_include_tax">; currency: string }) {
  const t = totals(subtotal, Number(branch.tax_rate), branch.prices_include_tax);
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-ink pt-3" aria-live="polite">
      {t.tax > 0 && !branch.prices_include_tax && (<><dt className="text-ink-soft">المجموع قبل الضريبة</dt><dd>{money(t.subtotal, currency)}</dd></>)}
      {t.tax > 0 && (<><dt className="text-ink-soft">{branch.prices_include_tax ? "منها ضريبة" : "ضريبة"} {Number(branch.tax_rate)}%</dt><dd className="text-ink-soft">{money(t.tax, currency)}</dd></>)}
      <dt className="text-lg font-semibold">الإجمالي</dt><dd className="text-lg font-semibold">{money(t.total, currency)}</dd>
    </dl>
  );
}

export function CartPanel({ cart, branch, currency, slug, blocked, onQuantity }: {
  cart: ResolvedCart; branch: PublicBranch; currency: string; slug: string; blocked?: string; onQuantity: (key: string, n: number) => void;
}) {
  if (!cart.lines.length) return <p className="py-8 text-center text-ink-soft">سلتك فارغة. اختر صنفًا من القائمة.</p>;
  return (
    <>
      <CartLines cart={cart} currency={currency} onQuantity={onQuantity} />
      <TotalRows subtotal={cart.subtotal} branch={branch} currency={currency} />
      <ButtonLink href={`/r/${slug}/checkout`} className="mt-4 w-full" aria-disabled={blocked ? true : undefined} tabIndex={blocked ? -1 : undefined}>{blocked ?? "متابعة الطلب"}</ButtonLink>
    </>
  );
}
