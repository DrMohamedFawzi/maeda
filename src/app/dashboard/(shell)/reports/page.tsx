import type { Metadata } from "next";
import Form from "next/form";
import type { ReactNode } from "react";
import { Alert, Button, Empty, Input, PageHead, Panel, Select } from "@/components/ui";
import { toAppError } from "@/lib/errors";
import { dateIn } from "@/lib/hours";
import { METHOD, RANK, TYPE } from "@/lib/labels";
import { money } from "@/lib/money";
import { requireRestaurant } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import type { OrderType, PaymentMethod, Report } from "@/lib/types";

export const metadata: Metadata = { title: "التقارير" };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { restaurant, role, branch_id, branches } = await requireRestaurant("staff");
  const raw = await searchParams;
  const one = (k: string) => (typeof raw[k] === "string" ? raw[k] : "");
  const manager = RANK[role] >= 3;
  const first = branches[0]!;
  const branch = branches.find((b) => b.id === one("branch")) ?? (branch_id || !manager || branches.length === 1 ? first : null);
  const today = dateIn(new Date(), (branch ?? first).timezone);
  const from = manager && ISO.test(one("from")) ? one("from") : today;
  const to = manager && ISO.test(one("to")) ? one("to") : today;

  const { data, error } = await (await userClient()).rpc("get_report", { p_restaurant: restaurant.id, p_branch: branch?.id ?? null, p_from: from, p_to: to });
  const r = data as Report | null;
  const cash = (n: number) => money(n, restaurant.currency);
  const busiest = Math.max(1, ...(r?.by_hour.map((h) => h.orders) ?? []));
  const best = Math.max(1, ...(r?.by_day.map((d) => d.sales) ?? []));

  return (
    <>
      <PageHead title="التقارير" note={manager ? "الطلبات المُسلّمة فقط، حسب يوم عمل الفرع." : "طلبات اليوم المُسلّمة في فرعك."} />
      {manager && (
        <Form action="" className="mb-6 grid grid-cols-2 items-end gap-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
          <Input id="from" label="من" type="date" defaultValue={from} max={today} /><Input id="to" label="إلى" type="date" defaultValue={to} max={today} />
          {branches.length > 1 ? <Select id="branch" label="الفرع" defaultValue={branch?.id ?? ""}>{!branch_id && <option value="">كل الفروع</option>}{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select> : <span className="hidden md:block" />}
          <Button type="submit" variant="dark">عرض</Button>
        </Form>
      )}
      {error && <Alert>{toAppError(error).message}</Alert>}
      {r && (r.orders === 0 ? <Empty title="لا طلبات مُسلّمة في هذه الفترة">{r.cancelled > 0 && <p>أُلغي {r.cancelled} من الطلبات.</p>}</Empty> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <dl className="grid gap-x-8 gap-y-4 border-y-2 border-coal py-5 sm:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
            <div><dt className="text-ink-soft">المبيعات</dt><dd className="text-[2.25rem] font-bold leading-tight">{cash(r.sales)}</dd></div>
            {([["الطلبات", r.orders], ["متوسط الطلب", cash(r.average)], ["زمن التحضير", r.prep_minutes === null ? "غير متاح" : `${r.prep_minutes} د`], ["ملغاة", r.cancelled]] as const).map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-2 sm:block"><dt className="text-ink-soft">{k}</dt><dd className="text-xl font-semibold">{v}</dd></div>)}
          </dl>
          {r.by_day.length > 1 && <Panel title="المبيعات حسب اليوم">
            <div className="relative overflow-x-auto"><ol className="flex h-52 min-w-full items-end gap-1" style={{ width: `${r.by_day.length * 1.75}rem` }}>
              {r.by_day.map((d, i) => <li key={d.day} title={`${d.day}: ${cash(d.sales)}`} className="flex h-full flex-1 flex-col justify-end text-center"><span className="sr-only">{d.day}: {cash(d.sales)}</span><span aria-hidden className={`mx-auto w-full max-w-10 rounded-t-sm ${d.sales === best ? "bg-brand" : "bg-coal-line"}`} style={{ height: `${(d.sales / best) * 85}%` }} /><span aria-hidden className="mt-1 h-5 text-xs text-ink-soft">{r.by_day.length <= 14 || i % 7 === 0 ? <span className="ltr whitespace-nowrap">{Number(d.day.slice(8))}/{Number(d.day.slice(5, 7))}</span> : ""}</span></li>)}
            </ol></div>
          </Panel>}
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Panel title="الأكثر طلبًا"><ol className="divide-y divide-line">{r.top_items.map((i, n) => <li key={i.name} className="grid grid-cols-[1.75rem_1fr_auto_6rem] gap-2 py-2"><span className="text-ink-soft">{n + 1}</span><span>{i.name}</span><strong>{i.quantity}</strong><span className="text-end text-ink-soft">{cash(i.sales)}</span></li>)}</ol></Panel>
            <div className="grid content-start gap-6">
              <Panel title="ساعات الذروة"><ol className="grid gap-1 text-sm">{r.by_hour.filter((h) => h.orders).map((h) => <Row key={h.hour} label={<span className="ltr">{String(h.hour).padStart(2, "0")}:00</span>} value={h.orders} share={h.orders / busiest} strong={h.orders === busiest} />)}</ol></Panel>
              <Panel title="الدفع ونوع الطلب"><dl className="grid grid-cols-[1fr_auto] gap-y-2">
                {Object.entries(r.by_method).map(([k, v]) => <Pair key={k} k={METHOD[k as PaymentMethod]} v={cash(v)} />)}{Object.entries(r.by_type).map(([k, v]) => <Pair key={k} k={TYPE[k as OrderType]} v={`${v} طلب`} />)}
              </dl></Panel>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
const Pair = ({ k, v }: { k: string; v: string }) => <><dt className="text-ink-soft">{k}</dt><dd className="font-medium">{v}</dd></>;
const Row = ({ label, value, share, strong }: { label: ReactNode; value: number; share: number; strong: boolean }) => (
  <li className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2">{label}<span aria-hidden className="h-3"><span className={`block h-full rounded-e-sm ${strong ? "bg-brand" : "bg-coal-line"}`} style={{ width: `${share * 100}%` }} /></span><span className="text-end">{value}</span></li>
);
