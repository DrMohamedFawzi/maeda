import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Badge, Button, ButtonLink, Empty, Input, PageHead, Select } from "@/components/ui";
import { dateTimeIn } from "@/lib/hours";
import { PAYMENT, STATUS, TYPE } from "@/lib/labels";
import { money, toLatinDigits } from "@/lib/money";
import { requireBranch } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "سجل الطلبات" };
const SIZE = 30;

export default async function HistoryPage({ params, searchParams }: { params: Promise<{ branch: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { branch, restaurant } = await requireBranch((await params).branch, "staff");
  const raw = await searchParams;
  const one = (k: string) => (typeof raw[k] === "string" ? raw[k].trim() : "");
  const [q, date, status, type] = [toLatinDigits(one("q")).slice(0, 60), one("date"), one("status"), one("type")];
  const page = Math.max(1, Math.min(1000, Number(one("page")) || 1));

  let query = (await userClient()).from("orders").select("id,number,type,status,payment_status,table_label,customer_name,total,created_at", { count: "exact" }).eq("branch_id", branch.id);
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) query = query.eq("business_date", date);
  if (status in STATUS) query = query.eq("status", status);
  if (type in TYPE) query = query.eq("type", type);
  if (/^\d{1,5}$/.test(q)) query = query.eq("number", Number(q));
  else if (/^\+?\d{6,}$/.test(q)) query = query.ilike("customer_phone", `%${q}%`);
  else if (q) query = query.ilike("customer_name", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  // PGRST103: صفحة بعد نهاية النتائج
  if (error && error.code !== "PGRST103") throw new Error("history", { cause: error });
  const orders = (data ?? []) as Order[];
  const pages = Math.ceil((count ?? 0) / SIZE);
  const to = (n: number) => `?${new URLSearchParams({ q, date, status, type, page: String(n) })}`;

  return (
    <>
      <PageHead title="سجل الطلبات" note={branch.name} />
      <Form action="" className="mb-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <Input id="q" label="رقم الطلب أو الاسم أو الجوال" type="search" defaultValue={q} />
        <Input id="date" label="اليوم" type="date" defaultValue={date} />
        <Select id="status" label="الحالة" defaultValue={status}><option value="">الكل</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select id="type" label="النوع" defaultValue={type}><option value="">الكل</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Button type="submit" variant="dark">بحث</Button>
      </Form>
      {!orders.length ? <Empty title="لا طلبات مطابقة"><Link className="text-brand underline" href="?">مسح البحث</Link></Empty> : (
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {orders.map((o) => (
            <li key={o.id}><Link href={`/dashboard/${branch.id}/orders/${o.id}`} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-sand md:grid-cols-[4rem_1.4fr_1.2fr_1.4fr_auto]">
              <strong className="text-lg">{o.number}</strong>
              <span>{o.type === "dine_in" ? `طاولة ${o.table_label}` : `استلام${o.customer_name ? `، ${o.customer_name}` : ""}`}</span>
              <span className="text-end font-medium md:order-last">{money(o.total, restaurant.currency)}</span>
              <span className="col-start-2 text-sm text-ink-soft md:col-auto">{dateTimeIn(o.created_at, branch.timezone)}</span>
              <span className="col-start-2 flex flex-wrap gap-1 md:col-auto"><Badge tone={o.status === "cancelled" ? "bad" : o.status === "completed" ? "ok" : "busy"}>{STATUS[o.status]}</Badge><Badge>{PAYMENT[o.payment_status]}</Badge></span>
            </Link></li>
          ))}
        </ul>
      )}
      {pages > 1 && <nav aria-label="الصفحات" className="mt-4 flex items-center justify-between gap-4"><ButtonLink variant="outline" href={to(page - 1)} aria-disabled={page <= 1 || undefined}>الأحدث</ButtonLink><span className="text-sm text-ink-soft">صفحة {page} من {pages}</span><ButtonLink variant="outline" href={to(page + 1)} aria-disabled={page >= pages || undefined}>الأقدم</ButtonLink></nav>}
    </>
  );
}
