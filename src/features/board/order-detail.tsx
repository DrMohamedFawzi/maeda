"use client";
import { Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { Order } from "@/lib/types";
import { CancelDialog, PayDialog } from "./order-dialogs";

export function OrderDetailActions({ order, currency, isManager }: { order: Pick<Order, "id" | "number" | "total" | "status" | "payment_status">; currency: string; isManager: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<"pay" | "cancel" | null>(null);
  const close = () => { setOpen(null); router.refresh(); };
  const active = !["completed", "cancelled"].includes(order.status);
  const early = order.payment_status !== "paid" && ["pending", "accepted"].includes(order.status);
  return (
    <>
      {active && order.payment_status === "unpaid" && <Button onClick={() => setOpen("pay")}>تسجيل الدفع</Button>}
      {active && (isManager || early) && <Button variant="danger" onClick={() => setOpen("cancel")}>إلغاء الطلب</Button>}
      <Button variant="outline" onClick={() => window.print()}><Printer size={18} /> طباعة</Button>
      {open === "pay" && <PayDialog order={order} currency={currency} onClose={close} />}
      {open === "cancel" && <CancelDialog order={order} currency={currency} onClose={close} />}
    </>
  );
}
