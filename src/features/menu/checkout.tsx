"use client";
import { ArrowRight, CreditCard, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Alert, Button, ButtonLink, Empty, Input, Select, Skeleton, Textarea } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { pickupSlots, timeIn } from "@/lib/hours";
import type { PublicMenu } from "@/lib/types";
import { fieldErrors, publicOrder } from "@/lib/validators";
import { hydrateCart, resolveCart, useCart } from "./cart";
import { CartLines, TotalRows } from "./cart-panel";
import { useAvailability } from "./use-availability";

export function Checkout({ menu }: { menu: PublicMenu }) {
  const router = useRouter();
  const cart = useCart(menu.slug);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  useEffect(() => { void Promise.resolve(hydrateCart()).then(() => setReady(true)); }, []);

  const branch = menu.branches.find((b) => b.id === cart.visit?.branchId) ?? menu.branches[0]!;
  const table = cart.visit?.table;
  const { data: live, refetch } = useAvailability(branch.id);
  const resolved = resolveCart(cart.lines, menu, branch, live?.unavailable);
  const slots = useMemo(() => pickupSlots(branch.opening_hours, branch.timezone, branch.prep_minutes), [branch]);
  const back = table ? `/r/${menu.slug}/t/${table.code}` : `/r/${menu.slug}`;
  const closed = live && (!live.open || !live.accepting);

  if (!ready) return <div className="grid gap-4"><Skeleton className="h-40" /><Skeleton className="h-56" /></div>;
  if (!cart.lines.length && !busy) return <Empty title="سلتك فارغة"><ButtonLink href={back}>العودة إلى القائمة</ButtonLink></Empty>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const base = {
      branch: branch.id, note: text("note"), key: cart.orderKey,
      items: resolved.lines.map((l) => ({ item_id: l.itemId, quantity: l.quantity, option_ids: l.optionIds, note: l.note })),
    };
    const parsed = publicOrder.safeParse(table
      ? { ...base, type: "dine_in", table: table.code }
      : { ...base, type: "pickup", name: text("name"), phone: text("phone"), pickup_at: text("pickup_at") || null });
    if (!parsed.success) {
      const found = fieldErrors(parsed.error);
      setFields(found);
      document.getElementById(Object.keys(found)[0] ?? "")?.focus();
      return;
    }
    setFields({}); setError(""); setBusy(true);
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const body = await response.json();
      if (response.ok) { cart.clear(); router.replace(`/o/${body.token}`); return; }
      setError(body.error?.message ?? "تعذر إرسال الطلب.");
      if (body.error?.code === "ITEM_UNAVAILABLE") void refetch();
    } catch {
      setError("انقطع الاتصال. أعد الإرسال، ولن يتكرر الطلب إن كان قد وصل.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate>
      <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-ink-soft hover:text-ink"><ArrowRight size={18} /> القائمة</Link>
      <h1 className="text-title">{table ? `طلب لطاولة ${table.label}` : "طلب للاستلام"}</h1>
      <p className="text-ink-soft">{menu.name}، {branch.name}</p>

      <section className="mt-6" aria-label="الأصناف">
        {resolved.stale.length > 0 && (
          <Alert tone="warn">
            في سلتك {resolved.stale.length === 1 ? "صنف لم يعد متوفرًا" : "أصناف لم تعد متوفرة"} ولن تُرسل مع الطلب.{" "}
            <button type="button" className="font-medium underline" onClick={() => { cart.keepOnly(new Set(resolved.lines.map((l) => l.key))); toast("حُدّثت السلة"); }}>إزالتها</button>
          </Alert>
        )}
        <CartLines cart={resolved} currency={menu.currency} onQuantity={cart.setQuantity} />
        <TotalRows subtotal={resolved.subtotal} branch={branch} currency={menu.currency} />
      </section>

      {!table && (
        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Input id="name" label="الاسم" autoComplete="name" maxLength={60} error={fields.name} />
          <Input id="phone" label="رقم الجوال" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" className="text-right" error={fields.phone} hint="يستخدمه المطعم إن احتاج سؤالك عن الطلب." />
          <Select id="pickup_at" label="وقت الاستلام" wrap="sm:col-span-2" defaultValue="" error={fields.pickup_at}>
            <option value="">بأسرع وقت، خلال {branch.prep_minutes} دقيقة تقريبًا</option>
            {slots.map((s) => <option key={s.toISOString()} value={s.toISOString()}>{timeIn(s, branch.timezone)}</option>)}
          </Select>
        </section>
      )}
      <Textarea id="note" label="ملاحظة على الطلب" maxLength={300} rows={2} wrap="mt-4" />

      <fieldset className="mt-8">
        <legend className="font-semibold">الدفع</legend>
        <label className="mt-2 flex min-h-14 items-center gap-3 rounded-md border-2 border-brand bg-surface px-4 py-3">
          <input type="radio" name="payment" defaultChecked className="size-5 accent-brand" />
          <Store size={20} aria-hidden className="text-brand" />
          <span><span className="block font-medium">{table ? "ادفع عند الكاشير" : "ادفع عند الاستلام"}</span><span className="block text-sm text-ink-soft">نقدًا أو بالشبكة</span></span>
        </label>
        <label className="mt-2 flex min-h-14 cursor-not-allowed items-center gap-3 rounded-md border border-line bg-sand px-4 py-3 text-ink-soft">
          <input type="radio" name="payment" disabled className="size-5" />
          <CreditCard size={20} aria-hidden />
          <span>الدفع الإلكتروني <span className="text-sm">(قريبًا)</span></span>
        </label>
      </fieldset>

      <div className="mt-6 grid gap-3">
        {closed && <Alert tone="warn">المطعم لا يستقبل طلبات الآن. سلتك محفوظة، فعُد إليها حين يفتح.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Button type="submit" busy={busy} disabled={closed || !resolved.lines.length} className="min-h-12 w-full text-base">أرسل الطلب</Button>
      </div>
    </form>
  );
}
