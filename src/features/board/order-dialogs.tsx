"use client";
import { Banknote, CreditCard } from "lucide-react";
import { useState } from "react";
import { Alert, Button, Select, Textarea } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { METHOD, REASON } from "@/lib/labels";
import { money } from "@/lib/money";
import type { Order, PaymentMethod } from "@/lib/types";
import { useOrderAction } from "./api";

type Target = Pick<Order, "id" | "number" | "total" | "status" | "payment_status">;

export function PayDialog({ order, currency, deliver, onClose }: { order: Target; currency: string; deliver?: boolean; onClose: () => void }) {
  const complete = useOrderAction(onClose);
  const pay = useOrderAction(() => deliver
    ? complete.mutate({ name: "transition_order", args: { p_order: order.id, p_action: "complete" }, message: `سُلّم الطلب ${order.number}` })
    : onClose());
  const busy = pay.isPending || complete.isPending;
  return (
    <Dialog title={`دفع الطلب ${order.number}`} onClose={onClose}>
      <p className="text-ink-soft">المبلغ المطلوب</p>
      <p className="text-[2.5rem] font-bold leading-tight">{money(order.total, currency)}</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {(["cash", "card_terminal"] as PaymentMethod[]).map((m) => (
          <Button key={m} variant="outline" className="min-h-20 flex-col" disabled={busy}
            onClick={() => pay.mutate({ name: "record_payment", args: { p_order: order.id, p_method: m }, message: `سُجّل الدفع ${METHOD[m]}` })}>
            {m === "cash" ? <Banknote /> : <CreditCard />}{METHOD[m]}
          </Button>
        ))}
      </div>
      {deliver && <p className="mt-4 text-sm text-ink-soft">بعد تسجيل الدفع يُعلَّم الطلب كمُسلَّم.</p>}
    </Dialog>
  );
}

export function CancelDialog({ order, currency, onClose }: { order: Target; currency: string; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const cancel = useOrderAction(onClose);
  return (
    <Dialog title={`${order.status === "pending" ? "رفض" : "إلغاء"} الطلب ${order.number}`} onClose={onClose} footer={
      <>
        <Button variant="danger" busy={cancel.isPending} disabled={!reason}
          onClick={() => cancel.mutate({ name: "cancel_order", args: { p_order: order.id, p_reason: reason, p_note: note }, message: `أُلغي الطلب ${order.number}` })}>إلغاء الطلب</Button>
        <Button variant="ghost" onClick={onClose}>تراجع</Button>
      </>
    }>
      <div className="grid gap-4">
        {order.payment_status === "paid" && <Alert tone="warn">الطلب مدفوع. أعد للزبون {money(order.total, currency)}، وسيُسجَّل المبلغ كمسترد.</Alert>}
        <Select id="reason" label="السبب" value={reason} onChange={(e) => setReason(e.target.value)} hint="يظهر للزبون في صفحة التتبع.">
          <option value="" disabled>اختر السبب</option>
          {Object.entries(REASON).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Textarea id="cancel-note" label="ملاحظة داخلية (اختياري)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Dialog>
  );
}
