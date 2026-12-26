"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Check, Input, Panel, Select } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import type { Branch } from "@/lib/types";
import { DEFAULT_HOURS, HoursEditor, TIMEZONES } from "./hours-editor";
import { saveBranch } from "./settings-actions";

export function BranchForm({ branch, isOwner, timezone }: { branch: Branch | null; isOwner: boolean; timezone: string }) {
  const router = useRouter();
  const { busy, fields, submit } = useSubmit();
  const [hours, setHours] = useState(branch?.opening_hours ?? DEFAULT_HOURS);
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const on = (n: string) => f.get(n) === "on";
    submit(() => saveBranch(branch?.id ?? null, {
      name: f.get("name"), address: f.get("address"), phone: f.get("phone"), timezone: f.get("timezone"), opening_hours: hours, prep_minutes: f.get("prep_minutes"),
      allow_dine_in: on("allow_dine_in"), allow_pickup: on("allow_pickup"), auto_accept: on("auto_accept"),
      tax_rate: isOwner ? f.get("tax_rate") : branch!.tax_rate, prices_include_tax: isOwner ? on("prices_include_tax") : branch!.prices_include_tax, is_active: branch ? (isOwner ? on("is_active") : branch.is_active) : true,
    }), () => { toast("حُفظ الفرع"); router.push("/dashboard/branches"); });
  };
  return (
    <form onSubmit={save} noValidate className="grid items-start gap-6 lg:grid-cols-2">
      <div className="grid gap-6">
        <Panel title="الفرع"><div className="grid gap-4 sm:grid-cols-2">
          <Input id="name" label="الاسم" defaultValue={branch?.name} maxLength={60} error={fields.name} />
          <Input id="phone" label="الهاتف" type="tel" dir="ltr" className="text-right" defaultValue={branch?.phone} error={fields.phone} />
          <Input id="address" label="العنوان" defaultValue={branch?.address} maxLength={200} error={fields.address} wrap="sm:col-span-2" />
          <Select id="timezone" label="المنطقة الزمنية" defaultValue={branch?.timezone ?? timezone} error={fields.timezone}>{TIMEZONES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Input id="prep_minutes" label="مدة التحضير المتوقعة (دقيقة)" type="number" min={5} max={120} defaultValue={branch?.prep_minutes ?? 20} error={fields.prep_minutes} />
        </div></Panel>
        <Panel title="الطلبات">
          <Check name="allow_dine_in" label="الطلب من الطاولة" defaultChecked={branch?.allow_dine_in ?? true} />
          <Check name="allow_pickup" label="طلبات الاستلام" defaultChecked={branch?.allow_pickup ?? true} />
          <Check name="auto_accept" label="قبول الطلبات تلقائيًا" hint="يدخل الطلب المطبخ دون مراجعة الكاشير. اتركه مغلقًا إن كنت تخشى الطلبات الوهمية." defaultChecked={branch?.auto_accept ?? false} />
        </Panel>
        {isOwner && <Panel title="الضريبة والحالة">
          <Input id="tax_rate" label="نسبة الضريبة %" type="number" min={0} max={30} step="0.01" defaultValue={branch?.tax_rate ?? 0} error={fields.tax_rate} wrap="max-w-40" />
          <Check name="prices_include_tax" label="أسعار القائمة شاملة الضريبة" defaultChecked={branch?.prices_include_tax ?? true} />
          {branch && <Check name="is_active" label="الفرع يعمل" hint="إيقافه يخفيه من القائمة العامة." defaultChecked={branch.is_active} />}
        </Panel>}
      </div>
      <Panel><HoursEditor value={hours} onChange={setHours} /></Panel>
      <div className="flex gap-2 lg:col-span-2"><Button type="submit" busy={busy}>حفظ الفرع</Button><Button variant="ghost" onClick={() => router.push("/dashboard/branches")}>إلغاء</Button></div>
    </form>
  );
}
