import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge, PageHead, Panel, type Tone } from "@/components/ui";
import { OrderDetailActions } from "@/features/board/order-detail";
import { dateTimeIn } from "@/lib/hours";
import { METHOD, PAYMENT, RANK, REASON, STATUS } from "@/lib/labels";
import { money } from "@/lib/money";
import { requireBranch } from "@/lib/session";
import { userClient } from "@/lib/supabase/server";
import type { Order, OrderStatus } from "@/lib/types";
import { id as idSchema } from "@/lib/validators";

export const metadata: Metadata = { title: "تفاصيل الطلب" };
const TONE: Record<OrderStatus, Tone> = { pending: "warn", accepted: "neutral", preparing: "busy", ready: "ok", completed: "ok", cancelled: "bad" };

export default async function OrderPage({ params }: { params: Promise<{ branch: string; id: string }> }) {
  const p = await params;
  const { branch, restaurant, role } = await requireBranch(p.branch, "staff");
  if (!idSchema.safeParse(p.id).success) notFound();
  const db = await userClient();
  const { data, error } = await db.from("orders")
    .select("id,number,type,status,payment_status,payment_method,table_label,customer_name,customer_phone,pickup_at,subtotal,tax,total,note,cancel_reason,cancel_note,created_at,order_items(id,name_snapshot,quantity,line_total,note,modifiers_snapshot,position),order_events(id,to_status,actor_id,created_at)")
    .eq("branch_id", branch.id).eq("id", p.id).maybeSingle();
  if (error) throw new Error("order", { cause: error });
  if (!data) notFound();
  const o = data as unknown as Order & { order_events: { id: number; to_status: OrderStatus; actor_id: string | null; created_at: string }[] };
  const actors = [...new Set(o.order_events.flatMap((e) => e.actor_id ?? []))];
  const people = actors.length ? (await db.from("profiles").select("id,full_name").in("id", actors)).data ?? [] : [];
  const who = (id: string | null) => (id ? people.find((x) => x.id === id)?.full_name || "موظف" : "الزبون");

  return (
    <>
      <PageHead title={`الطلب ${o.number}`} note={`${dateTimeIn(o.created_at, branch.timezone)}، ${o.type === "dine_in" ? `طاولة ${o.table_label}` : "استلام"}`}>
        <span className="no-print contents"><OrderDetailActions order={{ id: o.id, number: o.number, total: o.total, status: o.status, payment_status: o.payment_status }} currency={restaurant.currency} isManager={RANK[role] >= 3} /></span>
      </PageHead>
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel>
          <div className="flex flex-wrap gap-2"><Badge tone={TONE[o.status]}>{STATUS[o.status]}</Badge><Badge tone={o.payment_status === "paid" ? "ok" : "neutral"}>{PAYMENT[o.payment_status]}{o.payment_method ? ` ${METHOD[o.payment_method]}` : ""}</Badge></div>
          {o.cancel_reason && <p className="mt-3 text-danger">{REASON[o.cancel_reason]}{o.cancel_note ? `: ${o.cancel_note}` : ""}</p>}
          <ul className="mt-3 divide-y divide-line">
            {[...o.order_items].sort((a, b) => a.position - b.position).map((i) => (
              <li key={i.id} className="grid grid-cols-[2.5rem_1fr_auto] py-3"><strong>{i.quantity}×</strong>
                <span>{i.name_snapshot}{i.modifiers_snapshot.length > 0 && <span className="block text-sm text-ink-soft">{i.modifiers_snapshot.map((m) => m.name).join("، ")}</span>}{i.note && <span className="block text-sm text-amber-ink">{i.note}</span>}</span>
                <span>{money(i.line_total, restaurant.currency)}</span></li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-ink pt-3">
            {o.tax > 0 && <><dt className="text-ink-soft">الضريبة</dt><dd className="text-ink-soft">{money(o.tax, restaurant.currency)}</dd></>}
            <dt className="text-lg font-semibold">الإجمالي</dt><dd className="text-lg font-semibold">{money(o.total, restaurant.currency)}</dd>
          </dl>
          {o.note && <p className="mt-4 rounded-sm bg-amber-soft px-3 py-2 text-amber-ink">{o.note}</p>}
        </Panel>
        <div className="no-print grid gap-6">
          {(o.customer_name || o.customer_phone) && <Panel title="الزبون"><p>{o.customer_name}</p>{o.customer_phone && <a className="ltr underline" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a>}{o.pickup_at && <p className="mt-2">يستلم {dateTimeIn(o.pickup_at, branch.timezone)}</p>}</Panel>}
          <Panel title="السجل"><ol className="grid gap-3">{[...o.order_events].sort((a, b) => a.id - b.id).map((e) => <li key={e.id} className="text-[0.9375rem]"><span className="font-medium">{STATUS[e.to_status]}</span><span className="block text-sm text-ink-soft">{dateTimeIn(e.created_at, branch.timezone)}، {who(e.actor_id)}</span></li>)}</ol></Panel>
        </div>
      </div>
    </>
  );
}
