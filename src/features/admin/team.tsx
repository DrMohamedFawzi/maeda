"use client";
import { Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, Badge, Button, Input, Panel, Select } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { useSubmit } from "@/hooks/use-submit";
import { ROLE } from "@/lib/labels";
import type { Role } from "@/lib/types";
import { inviteMember, revokeInvite, updateMember } from "./team-actions";

export type Member = { id: string; name: string; email: string; role: Role; branch_id: string | null; branch: string | null; is_active: boolean; can_manage: boolean };
type Invite = { id: string; email: string; role: Role; expired: boolean };
type Props = { members: Member[]; invites: Invite[]; branches: { id: string; name: string }[]; isOwner: boolean; ownBranch: string | null };
const WHAT: Partial<Record<Role, string>> = {
  kitchen: "يرى شاشة المطبخ والتوفر فقط، دون أسماء الزبائن أو المبالغ.", staff: "يقبل الطلبات ويسلّمها ويسجل الدفع، ويرى تقرير يومه.",
  manager: "كل ما سبق، مع القائمة والأسعار والطاولات والموظفين والتقارير.",
};

export function Team({ members, invites, branches, isOwner, ownBranch }: Props) {
  const { busy, fields, submit } = useSubmit();
  const [role, setRole] = useState<Role>("staff");
  const [link, setLink] = useState<{ url: string; emailed: boolean } | null>(null);
  const roles: Role[] = isOwner ? ["staff", "kitchen", "manager"] : ["staff", "kitchen"];
  const branchOptions = <>{!ownBranch && <option value="">كل الفروع</option>}{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</>;
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget; const f = new FormData(form);
    submit(() => inviteMember({ email: f.get("email"), role, branch_id: f.get("branch_id") || null }), (data) => { setLink(data); form.reset(); setRole("staff"); });
  };
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.6fr_1fr]">
      <ul className="divide-y divide-line rounded-md border border-line bg-surface">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-52"><p className="font-medium">{m.name || m.email}{!m.is_active && <span className="ms-2"><Badge tone="bad">موقوف</Badge></span>}</p><p className="ltr truncate text-end text-sm text-ink-soft">{m.email}</p></div>
            {m.can_manage ? (
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label={`دور ${m.name || m.email}`} value={m.role} disabled={busy} className="h-11 rounded-sm border border-line-strong bg-surface px-2 md:h-10" onChange={(e) => submit(() => updateMember(m.id, { role: e.target.value, branch_id: m.branch_id, active: m.is_active }), () => toast("حُدّث الدور"))}>{roles.map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select>
                <select aria-label={`فرع ${m.name || m.email}`} value={m.branch_id ?? ""} disabled={busy} className="h-11 rounded-sm border border-line-strong bg-surface px-2 md:h-10" onChange={(e) => submit(() => updateMember(m.id, { role: m.role, branch_id: e.target.value || null, active: m.is_active }), () => toast("حُدّث الفرع"))}>{branchOptions}</select>
                <Button variant={m.is_active ? "ghost" : "outline"} disabled={busy} onClick={() => submit(() => updateMember(m.id, { role: m.role, branch_id: m.branch_id, active: !m.is_active }), () => toast(m.is_active ? "أُوقف الحساب وفقد الوصول فورًا" : "عاد الحساب للعمل"))}>{m.is_active ? "إيقاف" : "تفعيل"}</Button>
              </div>
            ) : <p className="text-sm">{ROLE[m.role]}<span className="text-ink-soft">، {m.branch ?? "كل الفروع"}</span></p>}
          </li>
        ))}
      </ul>
      <div className="grid gap-6">
        <Panel title="دعوة موظف">
          <form onSubmit={send} noValidate className="grid gap-4">
            <Input id="email" label="البريد الإلكتروني" type="email" dir="ltr" className="text-right" error={fields.email} />
            <Select id="role" label="الدور" value={role} onChange={(e) => setRole(e.target.value as Role)} hint={WHAT[role]}>{roles.map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</Select>
            <Select id="branch_id" label="الفرع" defaultValue={ownBranch ?? ""}>{branchOptions}</Select>
            <Button type="submit" busy={busy}>إنشاء الدعوة</Button>
          </form>
          {link && <div className="mt-4 grid gap-2"><Alert tone="ok">{link.emailed ? "أُرسلت الدعوة بالبريد." : "أرسل هذا الرابط للموظف بنفسك. لن يظهر مرة أخرى."}</Alert>{!link.emailed && <Button variant="outline" onClick={() => navigator.clipboard.writeText(link.url).then(() => toast("نُسخ الرابط"), () => toast("تعذر النسخ", true))}><Copy size={16} /> نسخ رابط الدعوة</Button>}</div>}
        </Panel>
        {invites.length > 0 && <Panel title="دعوات معلّقة"><ul className="divide-y divide-line">{invites.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="ltr block truncate">{i.email}</span><span className="text-sm text-ink-soft">{ROLE[i.role]}{i.expired && "، انتهت صلاحيتها"}</span></span><Button variant="ghost" disabled={busy} onClick={() => submit(() => revokeInvite(i.id), () => toast("أُلغيت الدعوة"))}>إلغاء</Button></li>)}</ul></Panel>}
      </div>
    </div>
  );
}
