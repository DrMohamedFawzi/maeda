"use client";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Alert, Badge, Button, ButtonLink, PageHead, Skeleton, cx } from "@/components/ui";
import { toast } from "@/components/ui/toast";
import { useBranchChannel } from "@/hooks/use-branch-channel";
import { useArrival, useChime, useNow } from "@/hooks/use-device";
import { toAppError } from "@/lib/errors";
import { timeIn } from "@/lib/hours";
import { PAYMENT, STATUS, TYPE } from "@/lib/labels";
import { money } from "@/lib/money";
import { browserClient, POLL_SECONDS } from "@/lib/supabase/browser";
import type { Order, OrderStatus } from "@/lib/types";
import { ORDER_COLUMNS, rpc, useOrderAction } from "./api";
import { CancelDialog, PayDialog } from "./order-dialogs";

type Props = { branch: { id: string; name: string; timezone: string; accepting: boolean }; currency: string; isManager: boolean };
const COLUMNS: { title: string; statuses: OrderStatus[]; empty: string }[] = [
  { title: "جديد", statuses: ["pending"], empty: "لا طلبات جديدة" },
  { title: "في المطبخ", statuses: ["accepted", "preparing"], empty: "المطبخ فارغ" },
  { title: "جاهز", statuses: ["ready"], empty: "لا شيء للتسليم" },
];

export function OrdersBoard({ branch, currency, isManager }: Props) {
  const { live, interval } = useBranchChannel(branch.id, "orders");
  const { data: orders, error, isPending } = useQuery({
    queryKey: ["orders", branch.id], refetchInterval: interval,
    queryFn: async () => {
      const { data, error } = await browserClient().from("orders").select(ORDER_COLUMNS).eq("branch_id", branch.id)
        .in("status", ["pending", "accepted", "preparing", "ready"]).order("created_at").limit(200);
      if (error) throw toAppError(error);
      return data as unknown as Order[];
    },
  });
  const chime = useChime();
  useArrival(orders?.filter((o) => o.status === "pending" || o.status === "ready").map((o) => o.id + o.status), chime.ring);
  const now = useNow();
  const [tab, setTab] = useState(0);
  const [accepting, setAccepting] = useState(branch.accepting);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<{ kind: "pay" | "deliver" | "cancel"; order: Order } | null>(null);
  const action = useOrderAction();

  async function toggleAccepting() {
    setSaving(true);
    try {
      await rpc("set_accepting_orders", { p_branch: branch.id, p_accepting: !accepting });
      setAccepting(!accepting);
      toast(accepting ? "أوقفت استقبال الطلبات. الزبائن يرون «متوقف مؤقتًا»." : "عاد استقبال الطلبات");
    } catch (e) { toast((e as { message?: string }).message ?? "تعذر الحفظ", true); }
    setSaving(false);
  }

  return (
    <>
      <PageHead title="الطلبات" note={<span className="inline-flex items-center gap-2"><span aria-hidden className={cx("size-2 rounded-full", error ? "bg-danger" : "bg-ok")} />{error ? "غير متصل" : live ? "تحديث فوري" : `تحديث كل ${POLL_SECONDS} ثوانٍ`}</span>}>
        <Button variant="outline" aria-pressed={chime.on} onClick={chime.toggle}>{chime.on ? <Bell size={18} /> : <BellOff size={18} />}{chime.on ? "الصوت يعمل" : "تفعيل الصوت"}</Button>
        <Button variant={accepting ? "outline" : "dark"} busy={saving} onClick={toggleAccepting}>{accepting ? "إيقاف الاستقبال" : "استئناف الاستقبال"}</Button>
        <ButtonLink href={`/dashboard/${branch.id}/orders/new`}><Plus size={18} /> طلب جديد</ButtonLink>
      </PageHead>
      {!accepting && <div className="mb-4"><Alert tone="warn">استقبال طلبات الزبائن متوقف. الطلب اليدوي ما زال يعمل.</Alert></div>}
      {error && <div className="mb-4"><Alert>انقطع الاتصال. نعيد المحاولة تلقائيًا، وقد تكون القائمة أدناه قديمة.</Alert></div>}

      <div role="tablist" aria-label="حالة الطلبات" className="mb-4 grid grid-cols-3 border-b border-line lg:hidden">
        {COLUMNS.map((c, i) => (
          <button key={c.title} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
            className={cx("min-h-12 border-b-2 font-medium", tab === i ? "border-brand text-brand" : "border-transparent text-ink-soft")}>
            {c.title} ({orders?.filter((o) => c.statuses.includes(o.status)).length ?? 0})
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {COLUMNS.map((c, i) => {
          const list = orders?.filter((o) => c.statuses.includes(o.status)) ?? [];
          return (
            <section key={c.title} aria-label={c.title} className={cx("lg:block", tab !== i && "hidden")}>
              <h2 className="mb-3 hidden items-baseline justify-between border-b-2 border-coal pb-2 text-lg lg:flex">{c.title}<span className="text-ink-soft">{list.length}</span></h2>
              {isPending ? <div className="grid gap-3"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>
                : !list.length ? <p className="py-8 text-center text-ink-soft">{c.empty}</p>
                : <ul className="grid gap-3">{list.map((o) => (
                  <li key={o.id}><OrderCard order={o} {...{ currency, now, isManager }} href={`/dashboard/${branch.id}/orders/${o.id}`} timezone={branch.timezone}
                    busy={action.isPending && action.variables?.args.p_order === o.id}
                    onStep={(a) => action.mutate({ name: "transition_order", args: { p_order: o.id, p_action: a } })}
                    onDialog={(kind) => setDialog({ kind, order: o })} /></li>))}</ul>}
            </section>
          );
        })}
      </div>
      {dialog && (dialog.kind === "cancel"
        ? <CancelDialog order={dialog.order} currency={currency} onClose={() => setDialog(null)} />
        : <PayDialog order={dialog.order} currency={currency} deliver={dialog.kind === "deliver"} onClose={() => setDialog(null)} />)}
    </>
  );
}

function OrderCard({ order: o, currency, now, isManager, href, timezone, busy, onStep, onDialog }: {
  order: Order; currency: string; now: number; isManager: boolean; href: string; timezone: string; busy: boolean;
  onStep: (action: string) => void; onDialog: (kind: "pay" | "deliver" | "cancel") => void;
}) {
  const waited = Math.max(0, Math.floor((now - new Date(o.created_at).getTime()) / 60_000));
  const waitingAccept = o.status === "pending" && waited >= 3;
  const paid = o.payment_status === "paid";
  const mayCancel = isManager || (!paid && (o.status === "pending" || o.status === "accepted"));
  return (
    <article className={cx("arrive rounded-md border bg-surface p-4", waitingAccept ? "late border-2 border-amber" : "border-line")}>
      <div className="flex items-start justify-between gap-3">
        <Link href={href} className="rounded-sm hover:underline"><span className="text-2xl font-bold leading-none">{o.number}</span>
          <span className="ms-2 font-medium">{o.type === "dine_in" ? `طاولة ${o.table_label}` : o.customer_name ? `استلام، ${o.customer_name}` : TYPE[o.type]}</span></Link>
        <span className={cx("shrink-0 text-sm", waited >= 20 ? "font-semibold text-danger" : waited >= 10 ? "font-semibold text-amber-ink" : "text-ink-soft")}>{waited < 1 ? "الآن" : `منذ ${waited} د`}</span>
      </div>
      <ul className="mt-3 grid gap-1 text-[0.9375rem]">
        {[...o.order_items].sort((a, b) => a.position - b.position).map((i) => (
          <li key={i.id}><strong>{i.quantity}×</strong> {i.name_snapshot}{i.modifiers_snapshot.length > 0 && <span className="text-ink-soft">، {i.modifiers_snapshot.map((m) => m.name).join("، ")}</span>}
            {i.note && <span className="block text-sm text-amber-ink">{i.note}</span>}</li>
        ))}
      </ul>
      {o.note && <p className="mt-2 rounded-sm bg-amber-soft px-2 py-1 text-sm text-amber-ink">{o.note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <strong className="text-base">{money(o.total, currency)}</strong>
        <Badge tone={paid ? "ok" : "neutral"}>{PAYMENT[o.payment_status]}</Badge>
        {(o.status === "accepted" || o.status === "preparing") && <Badge tone={o.status === "preparing" ? "busy" : "neutral"}>{STATUS[o.status]}</Badge>}
        {o.pickup_at && <Badge tone="warn">يستلم {timeIn(o.pickup_at, timezone)}</Badge>}
        {o.customer_phone && <a href={`tel:${o.customer_phone}`} className="inline-flex min-h-8 items-center gap-1 underline"><Phone size={14} aria-hidden /><span className="ltr">{o.customer_phone}</span></a>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {o.status === "pending" && <Button className="flex-1" busy={busy} onClick={() => onStep("accept")}>قبول</Button>}
        {o.status === "ready" && <Button className="flex-1" busy={busy} onClick={() => (paid ? onStep("complete") : onDialog("deliver"))}>{paid ? "تم التسليم" : "دفع وتسليم"}</Button>}
        {!paid && o.status !== "ready" && <Button variant="outline" disabled={busy} onClick={() => onDialog("pay")}>تسجيل الدفع</Button>}
        {mayCancel && <Button variant="ghost" disabled={busy} onClick={() => onDialog("cancel")}>{o.status === "pending" ? "رفض" : "إلغاء"}</Button>}
      </div>
    </article>
  );
}
