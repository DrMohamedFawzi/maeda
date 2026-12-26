"use client";
import { useState } from "react";

const n = (v: number) => Math.round(v).toLocaleString("en-US");

export function Commission() {
  const [orders, setOrders] = useState(400);
  const [average, setAverage] = useState(45);
  const [rate, setRate] = useState(20);
  const slider = (id: string, label: string, value: number, set: (v: number) => void, min: number, max: number, step: number, suffix = "") => (
    <div><label htmlFor={id} className="flex items-baseline justify-between gap-4"><span>{label}</span><output htmlFor={id} className="text-xl font-semibold">{n(value)}{suffix}</output></label><input id={id} type="range" {...{ min, max, step, value }} onChange={(e) => set(Number(e.target.value))} className="mt-2 h-8 w-full accent-brand" /></div>
  );
  return (
    <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16">
      <div className="grid gap-5">{slider("c-orders", "طلبات شهرية عبر تطبيقات التوصيل", orders, setOrders, 50, 3000, 50)}{slider("c-average", "متوسط قيمة الطلب", average, setAverage, 10, 200, 5)}{slider("c-rate", "نسبة عمولة التطبيق", rate, setRate, 15, 30, 1, "%")}</div>
      <p className="self-end border-s-4 border-brand ps-6 text-lg" aria-live="polite">تدفع عمولة شهرية قدرها<strong className="my-1 block text-[length:var(--text-display)] font-bold leading-tight text-brand">{n((orders * average * rate) / 100)}</strong>بعملتك. الطلب عبر رمز الطاولة أو رابط قائمتك لا عمولة عليه.</p>
    </div>
  );
}
