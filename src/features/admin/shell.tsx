"use client";
import { LogOut, Menu as MenuIcon, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { signOut } from "@/features/auth/actions";
import { RANK, ROLE } from "@/lib/labels";
import type { Role } from "@/lib/types";
import { switchRestaurant } from "./settings-actions";

type Props = {
  children: ReactNode; userName: string; current: string;
  restaurants: { id: string; name: string; role: Role; wide: boolean; branches: { id: string; name: string }[] }[];
};

export function Shell({ children, userName, current, restaurants }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);

  // الصفحات الخاصة بفرع تحدد المطعم من رابطها، وغيرها من آخر اختيار
  const inPath = path.split("/")[2] ?? "";
  const place = restaurants.find((r) => r.branches.some((b) => b.id === inPath)) ?? restaurants.find((r) => r.id === current) ?? restaurants[0]!;
  const branch = place.branches.find((b) => b.id === inPath) ?? place.branches[0];
  const rank = RANK[place.role];
  const daily: [string, string, number][] = branch ? [
    ["الطلبات", `/dashboard/${branch.id}/orders`, 2], ["المطبخ", `/dashboard/${branch.id}/kitchen`, 1], ["السجل", `/dashboard/${branch.id}/history`, 2],
    ["التوفر", `/dashboard/${branch.id}/availability`, 1], ["الطاولات", `/dashboard/${branch.id}/tables`, 3],
  ] : [];
  const manage: [string, string, boolean][] = [
    ["التقارير", "/dashboard/reports", rank >= 2], ["القائمة", "/dashboard/menu", rank >= 3 && place.wide], ["الموظفون", "/dashboard/staff", rank >= 3],
    ["الفروع", "/dashboard/branches", rank >= 3], ["الإعدادات", "/dashboard/settings", rank >= 4],
  ];
  const link = (label: string, href: string) => {
    const on = path === href || path.startsWith(`${href}/`);
    return <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className={cx("flex min-h-11 items-center border-s-4 px-4", on ? "border-amber bg-coal-soft font-semibold text-white" : "border-transparent text-white/80 hover:bg-coal-soft hover:text-white")}>{label}</Link></li>;
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr] print:block">
      <div className="no-print on-dark sticky top-0 z-30 flex items-center justify-between bg-coal px-4 py-2 text-white lg:hidden">
        <span className="font-semibold">{place.name}</span>
        <button type="button" aria-expanded={open} aria-controls="side" aria-label={open ? "إغلاق القائمة" : "فتح القائمة"} onClick={() => setOpen(!open)} className="grid size-11 place-items-center">{open ? <X /> : <MenuIcon />}</button>
      </div>
      <nav id="side" aria-label="التنقل" className={cx("no-print on-dark z-20 flex-col bg-coal text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto", open ? "fixed inset-x-0 bottom-0 top-15 flex overflow-y-auto" : "hidden")}>
        <div className="border-b border-coal-line p-4">
          <p className="hidden text-lg font-semibold lg:block">{place.name}</p>
          {restaurants.length > 1 && (
            <form action={switchRestaurant} className="mt-1"><select name="id" aria-label="المطعم" value={place.id} onChange={(e) => { e.target.form?.requestSubmit(); }} className="h-11 w-full rounded-sm border border-coal-line bg-coal px-2 md:h-10">{restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></form>
          )}
          {place.branches.length > 1 ? (
            <ul className="mt-2 flex flex-wrap gap-1">{place.branches.map((b) => <li key={b.id}><Link href={`/dashboard/${b.id}/${rank >= 2 ? "orders" : "kitchen"}`} aria-current={b.id === branch?.id ? "true" : undefined} className={cx("inline-flex min-h-9 items-center rounded-sm px-3 text-sm", b.id === branch?.id ? "bg-white text-ink" : "text-white/80 hover:bg-coal-soft")}>{b.name}</Link></li>)}</ul>
          ) : <p className="text-sm text-white/75">{branch?.name}</p>}
        </div>
        <ul className="py-3">{daily.filter(([, , need]) => rank >= need).map(([l, h]) => link(l, h))}</ul>
        {manage.some(([, , ok]) => ok) && <><p className="px-5 pt-2 text-sm text-white/60">الإدارة</p><ul className="py-1">{manage.filter(([, , ok]) => ok).map(([l, h]) => link(l, h))}</ul></>}
        <form action={signOut} className="mt-auto flex items-center justify-between gap-2 border-t border-coal-line p-4">
          <span className="min-w-0 text-sm"><span className="block truncate">{userName}</span><span className="text-white/75">{ROLE[place.role]}</span></span>
          <button aria-label="تسجيل الخروج" className="grid size-11 place-items-center rounded-sm hover:bg-coal-soft"><LogOut size={18} /></button>
        </form>
      </nav>
      <main id="main" className="min-w-0 px-4 py-6 sm:px-8 sm:py-8"><div className="mx-auto max-w-[76rem]">{children}</div></main>
    </div>
  );
}
