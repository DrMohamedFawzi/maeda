"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Check, Input, Panel, Select, Textarea } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import { TAG } from "@/lib/labels";
import { parseMoney, symbol, toInput } from "@/lib/money";
import { ImageUpload } from "./image-upload";
import { deleteItem, saveItem } from "./menu-actions";

export type EditableItem = { id: string; category_id: string; name: string; description: string; price: number; image_path: string | null; calories: number | null; tags: string[]; is_active: boolean; groups: string[] };

export function ItemForm({ item, categories, groups, restaurantId, currency, defaultCategory }: {
  item: EditableItem | null; categories: { id: string; name: string }[]; groups: { id: string; name: string; summary: string }[]; restaurantId: string; currency: string; defaultCategory?: string;
}) {
  const router = useRouter();
  const { busy, fields, submit } = useSubmit();
  const [image, setImage] = useState(item?.image_path ?? null);
  const [linked, setLinked] = useState(item?.groups ?? []);
  const [removing, setRemoving] = useState(false);
  const back = () => router.push("/dashboard/menu");
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    submit(() => saveItem(item?.id ?? null, {
      category_id: f.get("category_id"), name: f.get("name"), description: f.get("description"), price: parseMoney(String(f.get("price")), currency),
      image_path: image, calories: f.get("calories") ? Number(f.get("calories")) : null, tags: f.getAll("tags"), is_active: f.get("is_active") === "on",
    }, linked), () => { toast("حُفظ الصنف"); back(); });
  };
  return (
    <form onSubmit={save} noValidate className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="name" label="اسم الصنف" defaultValue={item?.name} maxLength={80} error={fields.name} wrap="sm:col-span-2" />
          <Input id="price" label={`السعر (${symbol(currency)})`} inputMode="decimal" autoComplete="off" defaultValue={item ? toInput(item.price, currency) : ""} error={fields.price} />
          <Select id="category_id" label="القسم" defaultValue={item?.category_id ?? defaultCategory ?? categories[0]?.id} error={fields.category_id}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Textarea id="description" label="الوصف" hint="المكونات أو طريقة التحضير بجملة واحدة." defaultValue={item?.description} maxLength={300} error={fields.description} wrap="sm:col-span-2" />
          <Input id="calories" label="السعرات (اختياري)" type="number" min={0} max={5000} defaultValue={item?.calories ?? ""} error={fields.calories} />
        </div>
        <fieldset className="mt-4"><legend className="text-sm font-medium">وسوم</legend><div className="flex flex-wrap gap-x-6">{Object.entries(TAG).map(([k, v]) => <Check key={k} name="tags" value={k} label={v} defaultChecked={item?.tags.includes(k)} />)}</div></fieldset>
        <Check name="is_active" label="ظاهر في القائمة" defaultChecked={item?.is_active ?? true} />
      </Panel>
      <div className="grid gap-6">
        <Panel><ImageUpload restaurantId={restaurantId} value={image} onChange={setImage} label="صورة الطبق" /></Panel>
        <Panel title="الإضافات">{groups.length ? groups.map((g) => <Check key={g.id} label={g.name} hint={g.summary} checked={linked.includes(g.id)} onChange={(e) => setLinked((all) => (e.target.checked ? [...all, g.id] : all.filter((x) => x !== g.id)))} />) : <p className="text-ink-soft">أنشئ مجموعة من صفحة القائمة، ثم اربطها هنا.</p>}</Panel>
      </div>
      <div className="flex flex-wrap gap-2 lg:col-span-2"><Button type="submit" busy={busy}>حفظ الصنف</Button><Button variant="ghost" onClick={back}>إلغاء</Button>{item && <Button variant="danger" className="ms-auto" onClick={() => setRemoving(true)}>حذف</Button>}</div>
      {removing && item && (
        <Dialog title={`حذف ${item.name}؟`} onClose={() => setRemoving(false)} footer={<><Button variant="danger" busy={busy} onClick={() => submit(() => deleteItem(item.id), () => { toast("حُذف الصنف"); back(); })}>حذف الصنف</Button><Button variant="ghost" onClick={() => setRemoving(false)}>تراجع</Button></>}>
          <p>يختفي من القائمة نهائيًا. الطلبات السابقة والتقارير لا تتغير.</p>
        </Dialog>
      )}
    </form>
  );
}
