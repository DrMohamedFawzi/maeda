import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/ui";
import { dateTimeIn } from "@/lib/hours";
import { ROLE, STATUS } from "@/lib/labels";
import { money } from "@/lib/money";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import type { OrderStatus, Role } from "@/lib/types";

export const metadata: Metadata = { title: "سجل التدقيق" };

export default async function AuditPage() {
  const { restaurant, branches } = await requireRestaurant("owner");
  const db = await userClient();
  const { data, error } = await db.from("audit_logs").select("id,actor_id,action,metadata,created_at").eq("restaurant_id", restaurant.id).order("id", { ascending: false }).limit(200);
  if (error) throw new Error("audit", { cause: error });
  const ids = [...new Set(data.flatMap((a) => a.actor_id ?? []))];
  const people = ids.length ? (await db.from("profiles").select("id,full_name").in("id", ids)).data ?? [] : [];
  const cash = (n: unknown) => money(Number(n), restaurant.currency);
  const describe = (action: string, m: Record<string, string>) => ({
    "order.cancelled": () => `ألغى الطلب ${m.number} وهو ${STATUS[m.from_status as OrderStatus]}${Number(m.refunded) ? `، واسترد ${cash(m.refunded)}` : ""}`,
    "item.price_changed": () => `غيّر سعر ${m.name} من ${cash(m.from)} إلى ${cash(m.to)}`,
    "item.branch_price_changed": () => (m.to === null ? "ألغى السعر الخاص لصنف في فرع" : `حدد سعرًا خاصًا لصنف في فرع: ${cash(m.to)}`),
    "item.deleted": () => `حذف الصنف ${m.name}`,
    "branch.finance_changed": () => `غيّر ضريبة أو حالة فرع: ${m.tax_from}% إلى ${m.tax_to}%`,
    "member.invited": () => `دعا ${m.email} بدور ${ROLE[m.role as Role]}`,
    "member.joined": () => `انضم بدور ${ROLE[m.role as Role]}`,
    "member.updated": () => `عدّل عضوًا: ${ROLE[m.role_from as Role]} إلى ${ROLE[m.role_to as Role]}، ${m.active_to ? "مفعّل" : "موقوف"}`,
  } as Record<string, () => string>)[action]?.() ?? action;
  return (
    <>
      <PageHead title="سجل التدقيق" note="آخر 200 إجراء حساس. للقراءة فقط، ولا يستطيع أحد من التطبيق تعديله، بمن فيهم أنت." />
      {!data.length ? <Empty title="لا إجراءات مسجلة بعد" /> : <ol className="divide-y divide-line rounded-md border border-line bg-surface">{data.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-x-6 px-4 py-3"><span><strong className="font-medium">{people.find((p) => p.id === a.actor_id)?.full_name || "مستخدم"}</strong> {describe(a.action, a.metadata as Record<string, string>)}</span><span className="text-sm text-ink-soft">{dateTimeIn(a.created_at, branches[0]?.timezone ?? "UTC")}</span></li>)}</ol>}
    </>
  );
}
