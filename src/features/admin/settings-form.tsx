"use client";
import { useState, type FormEvent } from "react";
import { Button, Check, Input, Panel, Textarea } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import { CURRENCIES } from "@/lib/money";
import type { Restaurant } from "@/lib/types";
import { ImageUpload } from "./image-upload";
import { deleteRestaurant, saveRestaurant } from "./settings-actions";

export function SettingsForm({ restaurant: r }: { restaurant: Restaurant }) {
  const { busy, fields, submit } = useSubmit();
  const [logo, setLogo] = useState(r.logo_path);
  const [removing, setRemoving] = useState(false);
  const [typed, setTyped] = useState("");
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    submit(() => saveRestaurant({ name: f.get("name"), slug: f.get("slug"), city: f.get("city"), description: f.get("description"), logo_path: logo, is_indexable: f.get("is_indexable") === "on" }), () => toast("حُفظت الإعدادات"));
  };
  return (
    <div className="grid max-w-3xl gap-6">
      <Panel><form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ImageUpload restaurantId={r.id} value={logo} onChange={setLogo} label="الشعار" square /></div>
        <Input id="name" label="اسم المطعم" defaultValue={r.name} maxLength={60} error={fields.name} />
        <Input id="city" label="المدينة" defaultValue={r.city} maxLength={60} error={fields.city} />
        <Input id="slug" label="رابط القائمة" dir="ltr" defaultValue={r.slug} error={fields.slug} hint="تغييره يوقف رموز QR المطبوعة، وعليك طباعتها من جديد." wrap="sm:col-span-2" />
        <Textarea id="description" label="وصف قصير" defaultValue={r.description} maxLength={300} wrap="sm:col-span-2" />
        <p className="text-sm text-ink-soft sm:col-span-2">العملة: {CURRENCIES[r.currency]?.label}. لا تتغير بعد إنشاء المطعم كي تبقى الطلبات والتقارير صحيحة.</p>
        <Check name="is_indexable" label="إظهار القائمة في محركات البحث" defaultChecked={r.is_indexable} className="sm:col-span-2" />
        <Button type="submit" busy={busy} className="justify-self-start">حفظ</Button>
      </form></Panel>
      <Panel title="حذف المطعم" note="تختفي القائمة ويفقد كل الموظفين الوصول فورًا. تبقى الطلبات محفوظة في قاعدة البيانات."><Button variant="danger" onClick={() => setRemoving(true)}>حذف المطعم</Button></Panel>
      {removing && <Dialog title={`حذف ${r.name}؟`} onClose={() => setRemoving(false)} footer={<><Button variant="danger" busy={busy} disabled={typed.trim() !== r.slug} onClick={() => submit(() => deleteRestaurant(typed))}>حذف المطعم</Button><Button variant="ghost" onClick={() => setRemoving(false)}>تراجع</Button></>}><Input id="confirm" label={`اكتب ${r.slug} للتأكيد`} dir="ltr" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Dialog>}
    </div>
  );
}
