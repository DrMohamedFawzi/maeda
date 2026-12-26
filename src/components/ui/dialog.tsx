"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from ".";

/** <dialog> الأصلي: حبس التركيز وEsc وإعادة التركيز من المتصفح نفسه. */
export function Dialog({ title, onClose, children, footer, wide }:
  { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={cx("sheet overflow-hidden bg-surface p-0", wide && "sm:!w-[44rem]")}>
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-line py-2 pe-2 ps-5">
          <h2 className="text-lg">{title}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="grid size-11 place-items-center rounded-sm text-ink-soft hover:bg-sand"><X size={20} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center gap-2 border-t border-line p-4">{footer}</div>}
      </div>
    </dialog>
  );
}
