"use client";
import { Plus, X } from "lucide-react";
import { DAY } from "@/lib/labels";
import { DAYS, type OpeningHours, type Period } from "@/lib/types";

const box = "h-11 rounded-sm border border-line-strong bg-surface px-2 md:h-10";
export const DEFAULT_HOURS: OpeningHours = Object.fromEntries(DAYS.map((d) => [d, [{ open: "10:00", close: "23:00" }]]));
// السبت أول الأسبوع
const WEEK = [DAYS[6], ...DAYS.slice(0, 6)] as const;

export function HoursEditor({ value, onChange }: { value: OpeningHours; onChange: (v: OpeningHours) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">ساعات العمل</legend>
      <p className="text-[0.8125rem] text-ink-soft">إن كان الإغلاق بعد منتصف الليل فاكتبه كما هو، مثل 18:00 إلى 02:00.</p>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {WEEK.map((d) => {
          const periods = value[d] ?? [];
          const set = (list: Period[]) => onChange({ ...value, [d]: list });
          return (
            <li key={d} className="grid grid-cols-[6.5rem_1fr] items-start gap-2 py-2">
              <label className="flex min-h-11 items-center gap-2 md:min-h-10"><input type="checkbox" className="size-4 accent-brand" checked={periods.length > 0} onChange={(e) => set(e.target.checked ? [{ open: "10:00", close: "23:00" }] : [])} />{DAY[d]}</label>
              <div className="grid gap-2">
                {!periods.length && <span className="flex min-h-11 items-center text-ink-soft md:min-h-10">مغلق</span>}
                {periods.map((p, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <input type="time" required aria-label={`${DAY[d]} يفتح`} value={p.open} className={box} onChange={(e) => set(periods.map((x, n) => (n === i ? { ...x, open: e.target.value } : x)))} />
                    <span className="text-ink-soft">إلى</span>
                    <input type="time" required aria-label={`${DAY[d]} يغلق`} value={p.close} className={box} onChange={(e) => set(periods.map((x, n) => (n === i ? { ...x, close: e.target.value } : x)))} />
                    {i === 0 && periods.length === 1 && <button type="button" className="inline-flex min-h-11 items-center gap-1 px-1 text-sm text-brand" onClick={() => set([...periods, { open: "18:00", close: "23:00" }])}><Plus size={14} /> فترة</button>}
                    {i === 1 && <button type="button" aria-label="حذف الفترة الثانية" className="grid size-11 place-items-center" onClick={() => set([periods[0]!])}><X size={16} /></button>}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
export const TIMEZONES: [string, string][] = [["Asia/Hebron", "فلسطين (الضفة)"], ["Asia/Gaza", "فلسطين (غزة)"], ["Asia/Amman", "الأردن"], ["Africa/Cairo", "مصر"], ["Asia/Riyadh", "السعودية"], ["Asia/Dubai", "الإمارات"], ["Asia/Kuwait", "الكويت"], ["Asia/Qatar", "قطر"], ["Asia/Bahrain", "البحرين"], ["Asia/Muscat", "عُمان"]];
