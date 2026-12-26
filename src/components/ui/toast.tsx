"use client";
import { create } from "zustand";
import { cx } from ".";

type Toast = { id: number; text: string; bad?: boolean };
const useToasts = create<{ list: Toast[] }>(() => ({ list: [] }));
let next = 0;

export function toast(text: string, bad = false) {
  const id = ++next;
  useToasts.setState((s) => ({ list: [...s.list.slice(-2), { id, text, bad }] }));
  setTimeout(() => useToasts.setState((s) => ({ list: s.list.filter((t) => t.id !== id) })), bad ? 7000 : 2800);
}

export function Toaster() {
  const list = useToasts((s) => s.list);
  return (
    <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 top-4 z-50 grid justify-items-center gap-2 sm:bottom-6 sm:top-auto sm:justify-items-end">
      {list.map((t) => (
        <p key={t.id} className={cx("arrive rounded-sm px-4 py-3 text-[0.9375rem] font-medium text-white shadow-lg", t.bad ? "bg-brand-dark" : "bg-ok")}>{t.text}</p>
      ))}
    </div>
  );
}
