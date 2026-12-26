"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Printer } from "lucide-react";
import { useEffect } from "react";
import { Alert, Badge, Button, ButtonLink, cx } from "@/components/ui";
import { timeIn } from "@/lib/hours";
import { PAYMENT, REASON } from "@/lib/labels";
import { money } from "@/lib/money";
import { browserClient, POLL_SECONDS } from "@/lib/supabase/browser";
import type { OrderStatus, Tracking } from "@/lib/types";

const STEPS: OrderStatus[] = ["pending", "accepted", "preparing", "ready", "completed"];
const headline = (t: Tracking) => ({
  pending: "وصل طلبك، بانتظار قبول المطعم",
  accepted: "قبل المطعم طلبك",
  preparing: "طلبك قيد التحضير",
  ready: t.type === "pickup" ? "طلبك جاهز للاستلام" : "طلبك جاهز وفي طريقه إليك",
  completed: "سُلّم الطلب. صحتين",
  cancelled: "أُلغي الطلب",
})[t.status];
const STEP_LABEL = ["أُرسل", "قُبل", "يُحضّر", "جاهز", "سُلّم"];

export function Tracker({ token, initial }: { token: string; initial: Tracking }) {
  const client = useQueryClient();
  const { data: t, isError } = useQuery({
    queryKey: ["track", token], initialData: initial,
    queryFn: async () => {
      const { data, error } = await browserClient().rpc("get_order_tracking", { p_token: token });
      if (error || !data) throw error ?? new Error("missing");
      return data as Tracking;
    },
    // البث الفوري هو الأصل؛ هذا احتياط إن انقطع
    refetchInterval: (q) => (["completed", "cancelled"].includes(q.state.data?.status ?? "") ? false : POLL_SECONDS * 1000),
  });
  const live = !["completed", "cancelled"].includes(t.status);
  useEffect(() => {
    if (!live) return;
    const supabase = browserClient();
    const channel = supabase.channel(`order:${token}`)
      .on("broadcast", { event: "status" }, () => void client.invalidateQueries({ queryKey: ["track", token] })).subscribe();
    return () => void supabase.removeChannel(channel);
  }, [client, live, token]);

  const at = STEPS.indexOf(t.status);
  return (
    <main id="main" className="mx-auto max-w-xl px-4 pb-16 pt-8 sm:px-6">
      <p className="text-ink-soft">{t.restaurant}، {t.branch}</p>
      <div className="mt-1 flex items-start justify-between gap-4">
        <h1 aria-live="polite" className={cx("text-title", t.status === "ready" && "text-ok", t.status === "cancelled" && "text-danger")}>{headline(t)}</h1>
        <p className="shrink-0 text-end"><span className="block text-sm text-ink-soft">رقم الطلب</span><span className="text-[2.5rem] font-bold leading-none">{t.number}</span></p>
      </div>
      {live && t.expected_at && t.status !== "ready" && <p className="mt-2 text-lg">{t.pickup_at ? "موعد الاستلام" : "متوقع نحو"} <strong>{timeIn(t.expected_at, t.timezone)}</strong></p>}
      {t.status === "cancelled" && (
        <div className="mt-4"><Alert>{t.cancel_reason && `السبب: ${REASON[t.cancel_reason]}. `}{t.payment_status === "refunded" ? "راجع الكاشير لاسترداد المبلغ." : "لم يُحصّل منك أي مبلغ."}</Alert></div>
      )}

      {t.status !== "cancelled" && (
        <ol className="no-print mt-8 grid grid-cols-5" aria-label="مراحل الطلب">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? "step" : undefined} className="relative grid justify-items-center gap-2 text-center text-sm">
              {i > 0 && <span aria-hidden className={cx("absolute end-1/2 top-[0.8125rem] h-0.5 w-full", i <= at ? "bg-ok" : "bg-line")} />}
              <span className={cx("relative z-10 grid size-7 place-items-center rounded-full border-2 text-white", i <= at ? "border-ok bg-ok" : "border-line bg-paper")}>{i <= at && <Check size={16} aria-hidden />}</span>
              <span className={i === at ? "font-semibold" : "text-ink-soft"}>{STEP_LABEL[i]}</span>
            </li>
          ))}
        </ol>
      )}
      {isError && <p role="alert" className="mt-4 text-sm text-danger">تعذر تحديث الحالة. نعيد المحاولة تلقائيًا.</p>}

      <section aria-label="الإيصال" className="mt-10 rounded-md border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-4 border-b border-ink pb-3">
          <p>{t.type === "dine_in" ? `طاولة ${t.table_label}` : "استلام"}، <span className="text-ink-soft">{timeIn(t.created_at, t.timezone)}</span></p>
          <Badge tone={t.payment_status === "paid" ? "ok" : "neutral"}>{PAYMENT[t.payment_status]}</Badge>
        </div>
        <ul className="divide-y divide-line">
          {t.items.map((i, n) => (
            <li key={n} className="grid grid-cols-[2rem_1fr_auto] py-3">
              <span className="font-semibold">{i.quantity}×</span>
              <span>{i.name}{i.modifiers.length > 0 && <span className="block text-sm text-ink-soft">{i.modifiers.map((m) => m.name).join("، ")}</span>}{i.note && <span className="block text-sm text-amber-ink">{i.note}</span>}</span>
              <span>{money(i.line_total, t.currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t border-ink pt-3">
          {t.tax > 0 && <><dt className="text-ink-soft">{t.tax_included ? "منها ضريبة" : "ضريبة"}</dt><dd className="text-ink-soft">{money(t.tax, t.currency)}</dd></>}
          <dt className="text-lg font-semibold">الإجمالي</dt><dd className="text-lg font-semibold">{money(t.total, t.currency)}</dd>
        </dl>
        {t.payment_status === "unpaid" && live && <p className="mt-3 text-[0.9375rem] text-ink-soft">{t.type === "pickup" ? "الدفع عند الاستلام، نقدًا أو بالشبكة." : "الدفع عند الكاشير، نقدًا أو بالشبكة."}</p>}
      </section>

      <div className="no-print mt-6 flex flex-wrap gap-2">
        <ButtonLink variant="outline" href={`/r/${t.slug}`}>قائمة {t.restaurant}</ButtonLink>
        <Button variant="ghost" onClick={() => window.print()}><Printer size={18} /> طباعة الإيصال</Button>
      </div>
      {t.branch_phone && <p className="mt-6 text-[0.9375rem] text-ink-soft">سؤال عن الطلب؟ اتصل بالمطعم: <a className="ltr underline" href={`tel:${t.branch_phone}`}>{t.branch_phone}</a></p>}
    </main>
  );
}
