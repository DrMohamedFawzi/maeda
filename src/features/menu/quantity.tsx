import { Minus, Plus, Trash2 } from "lucide-react";

const cell = "grid size-11 place-items-center rounded-sm hover:bg-sand disabled:opacity-40";
export function Quantity({ value, onChange, name, removable }: { value: number; onChange: (n: number) => void; name: string; removable?: boolean }) {
  const removes = removable && value === 1;
  return (
    <div role="group" aria-label={`كمية ${name}`} className="inline-flex w-fit shrink-0 items-center justify-self-start rounded-sm border border-line-strong bg-surface">
      <button type="button" className={cell} disabled={!removable && value <= 1} onClick={() => onChange(value - 1)} aria-label={removes ? `حذف ${name}` : "إنقاص"}>
        {removes ? <Trash2 size={16} /> : <Minus size={16} />}
      </button>
      <span aria-live="polite" className="w-7 text-center font-semibold">{value}</span>
      <button type="button" className={cell} disabled={value >= 20} onClick={() => onChange(value + 1)} aria-label="زيادة"><Plus size={16} /></button>
    </div>
  );
}
