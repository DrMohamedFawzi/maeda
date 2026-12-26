"use client";
import { useState, type FormEvent } from "react";
import { Button, Check, Input, Panel, Select } from "@/components/ui";
import { useSubmit } from "@/hooks/use-submit";
import { CURRENCIES } from "@/lib/money";
import { DEFAULT_HOURS, HoursEditor, TIMEZONES } from "./hours-editor";
import { createRestaurant } from "./settings-actions";

const TEMPLATES = [["fast_food", "وجبات سريعة", "برجر، سندويشات، بطاطا ومشروبات"], ["cafe", "مقهى", "قهوة ساخنة، مشروبات باردة، حلويات"], ["empty", "قائمة فارغة", "أبنيها من الصفر"]] as const;

export function Onboarding({ host }: { host: string }) {
  const { busy, fields, submit } = useSubmit();
  const [hours, setHours] = useState(DEFAULT_HOURS);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = Object.fromEntries(new FormData(event.currentTarget));
    submit(() => createRestaurant({ ...f, prices_include_tax: f.prices_include_tax === "on", opening_hours: hours }));
  };
  return (
    <form onSubmit={save} noValidate className="grid gap-6">
      <Panel title="المطعم"><div className="grid gap-4 sm:grid-cols-2">
        <Input id="name" label="اسم المطعم" maxLength={60} error={fields.name} />
        <Input id="city" label="المدينة" maxLength={60} error={fields.city} />
        <Input id="slug" label="رابط القائمة" dir="ltr" placeholder="my-restaurant" error={fields.slug} hint={<>أحرف إنجليزية وأرقام. يصبح <span className="ltr">{host}/r/my-restaurant</span></>} />
        <Select id="currency" label="العملة" defaultValue="ILS" hint="لا تتغير لاحقًا." error={fields.currency}>{Object.entries(CURRENCIES).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}</Select>
      </div></Panel>
      <Panel title="الفرع الأول"><div className="grid gap-4 sm:grid-cols-2">
        <Input id="branch_name" label="اسم الفرع" defaultValue="الفرع الرئيسي" maxLength={60} error={fields.branch_name} />
        <Input id="phone" label="هاتف الفرع (اختياري)" type="tel" dir="ltr" className="text-right" error={fields.phone} />
        <Input id="address" label="العنوان" maxLength={200} error={fields.address} wrap="sm:col-span-2" />
        <Select id="timezone" label="المنطقة الزمنية" defaultValue="Asia/Hebron" error={fields.timezone}>{TIMEZONES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input id="tax_rate" label="نسبة الضريبة %" type="number" min={0} max={30} step="0.01" defaultValue={0} error={fields.tax_rate} hint="ضع 0 إن لم تكن مسجلًا." />
        <Check name="prices_include_tax" label="الأسعار شاملة الضريبة" defaultChecked className="sm:col-span-2" />
      </div><div className="mt-4"><HoursEditor value={hours} onChange={setHours} /></div></Panel>
      <Panel title="بماذا نبدأ القائمة؟" note="أصناف وأسعار تجريبية تعدّلها بعد دقيقة. لا يراها أحد قبل أن تنشر.">
        <div className="divide-y divide-line border-y border-line">{TEMPLATES.map(([k, title, note], i) => <label key={k} className="flex min-h-14 cursor-pointer items-center gap-3 py-2"><input type="radio" name="template" value={k} defaultChecked={i === 0} className="size-5 accent-brand" /><span><span className="block font-medium">{title}</span><span className="text-sm text-ink-soft">{note}</span></span></label>)}</div>
      </Panel>
      <Button type="submit" busy={busy} className="min-h-12 justify-self-start px-8">إنشاء المطعم</Button>
    </form>
  );
}
