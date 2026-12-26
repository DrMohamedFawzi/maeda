"use client";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Badge, Button, ButtonLink, Empty, Input, cx } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import { money, parseMoney, symbol, toInput } from "@/lib/money";
import { deleteCategory, deleteGroup, reorder, saveCategory, saveGroup, setPublished } from "./menu-actions";

export type AdminCategory = { id: string; name: string; available_from: string | null; available_to: string | null; items: { id: string; name: string; price: number; is_active: boolean; image_path: string | null }[] };
export type AdminGroup = { id: string; name: string; min: number; max: number; options: { id: string; name: string; price: number; available: boolean }[] };

const move = <T,>(list: T[], from: number, by: number) => { const next = [...list]; const [x] = next.splice(from, 1); next.splice(from + by, 0, x!); return next; };
const arrow = "grid size-11 place-items-center rounded-sm text-ink-soft hover:bg-sand disabled:opacity-30 md:size-9";

export function PublishBar({ published, slug, canPublish, hasItems }: { published: boolean; slug: string; canPublish: boolean; hasItems: boolean }) {
  const { busy, submit } = useSubmit();
  return (
    <div className={cx("mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md px-4 py-3", published ? "bg-ok-soft" : "bg-amber-soft")}>
      <p className={cx("min-w-0 flex-1 basis-60 font-medium", published ? "text-ok" : "text-amber-ink")}>{published ? <>القائمة منشورة على <span className="ltr">/r/{slug}</span></> : "القائمة غير منشورة. لا يراها الزبائن ولا يمكنهم الطلب."}</p>
      {published && <ButtonLink variant="outline" href={`/r/${slug}`} target="_blank">فتح القائمة</ButtonLink>}
      {canPublish && <Button variant={published ? "ghost" : "primary"} busy={busy} disabled={!published && !hasItems} onClick={() => submit(() => setPublished(!published), () => toast(published ? "أُخفيت القائمة" : "نُشرت القائمة"))}>{published ? "إخفاء" : "نشر القائمة"}</Button>}
    </div>
  );
}

export function MenuManager({ categories, groups, currency }: { categories: AdminCategory[]; groups: AdminGroup[]; currency: string }) {
  const [category, setCategory] = useState<AdminCategory | "new" | null>(null);
  const [group, setGroup] = useState<AdminGroup | "new" | null>(null);
  const { busy, submit } = useSubmit();
  return (
    <div className="grid items-start gap-10 xl:grid-cols-[1fr_22rem]">
      <div>
        {!categories.length && <Empty title="ابدأ بأول قسم"><p>مثل: مقبلات، برجر، مشروبات.</p><Button onClick={() => setCategory("new")}>إضافة قسم</Button></Empty>}
        {categories.map((c, n) => (
          <section key={c.id} className="mb-8">
            <div className="flex flex-wrap items-center gap-1 border-b-2 border-coal pb-1">
              <h2 className="me-auto text-lg">{c.name}{c.available_from && <span className="ms-2 text-sm font-normal text-ink-soft"><span className="ltr">{c.available_from.slice(0, 5)}</span> إلى <span className="ltr">{c.available_to?.slice(0, 5)}</span></span>}</h2>
              <button type="button" className={arrow} disabled={busy || n === 0} aria-label={`تقديم قسم ${c.name}`} onClick={() => submit(() => reorder("menu_categories", move(categories, n, -1).map((x) => x.id)))}><ArrowUp size={16} /></button>
              <button type="button" className={arrow} disabled={busy || n === categories.length - 1} aria-label={`تأخير قسم ${c.name}`} onClick={() => submit(() => reorder("menu_categories", move(categories, n, 1).map((x) => x.id)))}><ArrowDown size={16} /></button>
              <button type="button" className={arrow} aria-label={`تعديل قسم ${c.name}`} onClick={() => setCategory(c)}><Pencil size={16} /></button>
              <ButtonLink variant="ghost" href={`/dashboard/menu/items/new?category=${c.id}`}><Plus size={16} /> صنف</ButtonLink>
            </div>
            {!c.items.length && <p className="py-4 text-ink-soft">القسم فارغ ولا يظهر للزبائن.</p>}
            <ul className="divide-y divide-line">
              {c.items.map((i, k) => (
                <li key={i.id} className="flex items-center gap-1 py-1">
                  <Link href={`/dashboard/menu/items/${i.id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm px-2 hover:bg-sand">
                    <span className={cx("min-w-0 flex-1 truncate", !i.is_active && "text-ink-soft")}>{i.name}</span>
                    {!i.is_active && <Badge>مخفي</Badge>}<span className="shrink-0 font-medium">{money(i.price, currency)}</span>
                  </Link>
                  <button type="button" className={arrow} disabled={busy || k === 0} aria-label={`تقديم ${i.name}`} onClick={() => submit(() => reorder("menu_items", move(c.items, k, -1).map((x) => x.id)))}><ArrowUp size={16} /></button>
                  <button type="button" className={arrow} disabled={busy || k === c.items.length - 1} aria-label={`تأخير ${i.name}`} onClick={() => submit(() => reorder("menu_items", move(c.items, k, 1).map((x) => x.id)))}><ArrowDown size={16} /></button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {categories.length > 0 && <Button variant="outline" onClick={() => setCategory("new")}><Plus size={18} /> إضافة قسم</Button>}
      </div>

      <section aria-label="مجموعات الإضافات" className="rounded-md border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg">الإضافات</h2><Button variant="ghost" onClick={() => setGroup("new")}><Plus size={16} /> مجموعة</Button></div>
        <p className="text-sm text-ink-soft">مثل الحجم أو الإضافات. تُنشأ مرة وتُربط بأي صنف.</p>
        <ul className="mt-3 divide-y divide-line">
          {groups.map((g) => (
            <li key={g.id}><button type="button" onClick={() => setGroup(g)} className="w-full rounded-sm px-2 py-2.5 text-start hover:bg-sand"><span className="font-medium">{g.name}</span><span className="block text-sm text-ink-soft">{g.options.map((o) => o.name).join("، ")}</span></button></li>
          ))}
        </ul>
      </section>
      {category && <CategoryDialog category={category === "new" ? null : category} onClose={() => setCategory(null)} />}
      {group && <GroupDialog group={group === "new" ? null : group} currency={currency} onClose={() => setGroup(null)} />}
    </div>
  );
}

function CategoryDialog({ category, onClose }: { category: AdminCategory | null; onClose: () => void }) {
  const { busy, fields, submit } = useSubmit();
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    submit(() => saveCategory(category?.id ?? null, { name: f.get("name"), available_from: f.get("available_from") || null, available_to: f.get("available_to") || null }), () => { toast("حُفظ القسم"); onClose(); });
  };
  return (
    <Dialog title={category ? "تعديل القسم" : "قسم جديد"} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4">
        <Input id="name" label="اسم القسم" defaultValue={category?.name} maxLength={40} error={fields.name} />
        <div className="grid grid-cols-2 gap-3">
          <Input id="available_from" label="يبدأ" type="time" defaultValue={category?.available_from?.slice(0, 5)} error={fields.available_from} />
          <Input id="available_to" label="ينتهي" type="time" defaultValue={category?.available_to?.slice(0, 5)} error={fields.available_to} />
        </div>
        <p className="text-sm text-ink-soft">اتركهما فارغين إن كان القسم متاحًا طوال الوقت.</p>
        <div className="flex gap-2"><Button type="submit" busy={busy}>حفظ</Button>{category && <Button variant="danger" disabled={busy} onClick={() => submit(() => deleteCategory(category.id), () => { toast("حُذف القسم"); onClose(); })}>حذف القسم</Button>}</div>
      </form>
    </Dialog>
  );
}

function GroupDialog({ group, currency, onClose }: { group: AdminGroup | null; currency: string; onClose: () => void }) {
  const { busy, fields, submit } = useSubmit();
  const [confirm, setConfirm] = useState(false);
  const [options, setOptions] = useState(() => group?.options.map((o) => ({ ...o, id: o.id as string | null, key: o.id, price: toInput(o.price, currency) })) ?? [{ id: null as string | null, key: "0", name: "", price: "0", available: true }]);
  const patch = (key: string, change: Partial<(typeof options)[number]>) => setOptions((all) => all.map((o) => (o.key === key ? { ...o, ...change } : o)));
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    submit(() => saveGroup(group?.id ?? null, { name: f.get("name"), min: Number(f.get("min")), max: Number(f.get("max")), options: options.map((o) => ({ id: o.id, name: o.name, price: parseMoney(o.price, currency), available: o.available })) }), () => { toast("حُفظت المجموعة"); onClose(); });
  };
  return (
    <Dialog title={group ? "تعديل المجموعة" : "مجموعة إضافات"} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-5">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Input id="name" label="الاسم" placeholder="الحجم" defaultValue={group?.name} maxLength={40} error={fields.name} />
          <Input id="min" label="أقل اختيار" type="number" min={0} max={20} defaultValue={group?.min ?? 0} error={fields.min} hint="0 = اختياري" />
          <Input id="max" label="أكثر اختيار" type="number" min={1} max={20} defaultValue={group?.max ?? 1} error={fields.max} />
        </div>
        <fieldset><legend className="font-semibold">الخيارات</legend>
          <ul className="mt-2 grid gap-3">
            {options.map((o, i) => (
              <li key={o.key} className="grid grid-cols-[1fr_6.5rem] items-end gap-2 border-b border-line pb-3 sm:grid-cols-[1fr_7rem_auto_auto]">
                <Input id={`options.${i}.name`} label="الاسم" value={o.name} maxLength={40} error={fields[`options.${i}.name`]} onChange={(e) => patch(o.key, { name: e.target.value })} />
                <Input id={`options.${i}.price`} label={`زيادة (${symbol(currency)})`} inputMode="decimal" value={o.price} error={fields[`options.${i}.price`]} onChange={(e) => patch(o.key, { price: e.target.value })} />
                <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-10"><input type="checkbox" className="size-4 accent-brand" checked={o.available} onChange={(e) => patch(o.key, { available: e.target.checked })} />متوفر</label>
                <Button variant="ghost" disabled={options.length === 1} onClick={() => setOptions((all) => all.filter((x) => x.key !== o.key))}>حذف</Button>
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="mt-3" disabled={options.length >= 30} onClick={() => setOptions((all) => [...all, { id: null, key: crypto.randomUUID(), name: "", price: "0", available: true }])}><Plus size={16} /> خيار</Button>
        </fieldset>
        <div className="flex flex-wrap gap-2"><Button type="submit" busy={busy}>حفظ</Button>
          {group && (confirm ? <Button variant="danger" disabled={busy} onClick={() => submit(() => deleteGroup(group.id), () => { toast("حُذفت المجموعة"); onClose(); })}>تأكيد: حذفها من كل الأصناف</Button> : <Button variant="ghost" onClick={() => setConfirm(true)}>حذف المجموعة</Button>)}</div>
      </form>
    </Dialog>
  );
}
