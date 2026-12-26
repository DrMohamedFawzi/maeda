import { DAYS, type OpeningHours } from "./types";

const MINUTE = 60_000;

/** الوقت المحلي للفرع ممثلًا كأنه UTC، ليسهل الحساب عليه. */
function wallClock(at: Date, timezone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(at).map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** فترات العمل بين أمس وبعد أسبوع، كأوقات حقيقية. */
function windows(hours: OpeningHours, timezone: string, now: Date) {
  const local = wallClock(now, timezone);
  const offset = local - Math.floor(now.getTime() / 1000) * 1000;
  const midnight = local - (local % (1440 * MINUTE));
  const list: { from: number; to: number }[] = [];
  for (let i = -1; i <= 7; i++) {
    const day = midnight + i * 1440 * MINUTE;
    for (const p of hours[DAYS[new Date(day).getUTCDay()]!] ?? []) {
      const from = day + minutes(p.open) * MINUTE;
      let to = day + minutes(p.close) * MINUTE;
      if (to <= from) to += 1440 * MINUTE;
      list.push({ from: from - offset, to: to - offset });
    }
  }
  return list.sort((a, b) => a.from - b.from);
}

export const isOpen = (hours: OpeningHours, timezone: string, now = new Date()) =>
  windows(hours, timezone, now).some((w) => now.getTime() >= w.from && now.getTime() < w.to);

export function nextOpening(hours: OpeningHours, timezone: string, now = new Date()): Date | null {
  const next = windows(hours, timezone, now).find((w) => w.from > now.getTime());
  return next ? new Date(next.from) : null;
}

/** مواعيد استلام كل 15 دقيقة داخل ساعات العمل لليوم الحالي. */
export function pickupSlots(hours: OpeningHours, timezone: string, prepMinutes: number, now = new Date()): Date[] {
  const step = 15 * MINUTE;
  const current = windows(hours, timezone, now).find((w) => now.getTime() >= w.from && now.getTime() < w.to);
  if (!current) return [];
  const slots: Date[] = [];
  const first = Math.ceil((now.getTime() + Math.max(15, prepMinutes) * MINUTE) / step) * step;
  for (let t = first; t < current.to && slots.length < 48; t += step) slots.push(new Date(t));
  return slots;
}

const fmt = (options: Intl.DateTimeFormatOptions) => (at: string | Date, timezone: string) =>
  new Intl.DateTimeFormat("ar-u-nu-latn", { ...options, timeZone: timezone }).format(new Date(at));
export const timeIn = fmt({ hour: "numeric", minute: "2-digit" });
export const dateTimeIn = fmt({ day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const dayTimeIn = fmt({ weekday: "long", hour: "numeric", minute: "2-digit" });
export const dateIn = (at: Date, timezone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(at);

export function categoryOpen(from: string | null, to: string | null, timezone: string, now = new Date()): boolean {
  if (!from || !to) return true;
  const t = (wallClock(now, timezone) / MINUTE) % 1440;
  return minutes(from) < minutes(to) ? t >= minutes(from) && t < minutes(to) : t >= minutes(from) || t < minutes(to);
}
