"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, BellOff, Maximize } from "lucide-react";
import Link from "next/link";
import { cx, Spinner } from "@/components/ui";
import { rpc, useOrderAction } from "@/features/board/api";
import { useBranchChannel } from "@/hooks/use-branch-channel";
import { useArrival, useChime, useNow, useWakeLock } from "@/hooks/use-device";
import { timeIn } from "@/lib/hours";
import { POLL_SECONDS } from "@/lib/supabase/browser";
import type { KitchenOrder } from "@/lib/types";

const control = "inline-flex min-h-12 items-center gap-2 rounded-sm border border-coal-line px-4 font-medium hover:bg-coal-soft";

export function KitchenView({ branch, exitHref }: { branch: { id: string; name: string; timezone: string }; exitHref: string | null }) {
  const { live, interval } = useBranchChannel(branch.id, "kitchen");
  const { data, error, isPending } = useQuery({
    queryKey: ["kitchen", branch.id], refetchInterval: interval,
    queryFn: () => rpc<KitchenOrder[]>("get_kitchen_orders", { p_branch: branch.id }),
  });
  const chime = useChime();
  const now = useNow(1000);
  const action = useOrderAction();
  useWakeLock();
  useArrival(data?.filter((o) => o.status === "accepted").map((o) => o.id), chime.ring);

  const cooking = data?.filter((o) => o.status !== "ready") ?? [];
  const ready = data?.filter((o) => o.status === "ready") ?? [];

  return (
    <div className="on-dark min-h-dvh bg-coal text-white">
      {error && <p role="alert" className="sticky top-0 z-10 bg-brand px-4 py-3 text-center text-lg font-semibold">غير متصل. نعيد المحاولة تلقائيًا، وقد تصل طلبات لا تظهر هنا.</p>}
      <header className="flex flex-wrap items-center gap-3 border-b border-coal-line px-4 py-3 sm:px-6">
        <h1 className="me-auto text-xl">المطبخ، {branch.name} <span className="ms-2 text-base font-normal text-white/75">{cooking.length} قيد العمل{live ? "" : `، تحديث كل ${POLL_SECONDS} ثوانٍ`}</span></h1>
        <button type="button" aria-pressed={chime.on} onClick={chime.toggle} className={cx(control, !chime.on && "border-amber bg-amber text-ink hover:bg-amber")}>{chime.on ? <Bell size={20} /> : <BellOff size={20} />}{chime.on ? "الصوت يعمل" : "تفعيل الصوت"}</button>
        <button type="button" className={control} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Maximize size={20} /> ملء الشاشة</button>
        <Link href={`/dashboard/${branch.id}/availability`} className={control}>صنف نفد</Link>
        {exitHref && <Link href={exitHref} className={control}><ArrowRight size={20} /> الطلبات</Link>}
      </header>

      <main id="main" className="p-4 sm:p-6">
        {isPending ? <p role="status" className="py-24 text-center text-xl text-white/75">جارٍ تحميل الطلبات</p>
          : !cooking.length && <p className="py-24 text-center text-2xl text-white/75">لا طلبات بانتظار التحضير</p>}
        <ul className="grid items-start gap-4 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]">
          {cooking.map((o) => {
            const seconds = Math.max(0, Math.floor((now - new Date(o.accepted_at).getTime()) / 1000));
            const minutes = Math.floor(seconds / 60);
            const level = minutes >= 20 ? 2 : minutes >= 10 ? 1 : 0;
            const started = o.status === "preparing";
            const busy = action.isPending && action.variables?.args.p_order === o.id;
            return (
              <li key={o.id} className={cx("arrive flex flex-col rounded-md border-t-8 bg-coal-soft", ["border-t-[#4ade80]", "border-t-amber", "border-t-[#f87171]"][level])}>
                <div className="flex items-start justify-between gap-3 px-4 pt-3">
                  <div><p className="text-[2rem] font-bold leading-none">{o.number}</p><p className="mt-1 text-lg">{o.type === "dine_in" ? `طاولة ${o.table_label}` : "استلام"}</p></div>
                  <div className="text-end">
                    <p role="timer" className={cx("ltr text-2xl font-semibold leading-none", ["text-white", "text-amber", "text-[#fca5a5]"][level])}>{minutes}:{String(seconds % 60).padStart(2, "0")}</p>
                    <p className="mt-1.5 text-sm text-white/80">{level === 2 ? "متأخر" : level === 1 ? "انتبه" : started ? "يُحضّر" : "لم يبدأ"}</p>
                  </div>
                </div>
                {o.pickup_at && <p className="px-4 pt-2 font-medium text-amber">يستلم {timeIn(o.pickup_at, branch.timezone)}</p>}
                <ul className="mt-3 grid gap-2.5 border-t border-coal-line px-4 pt-3 text-xl leading-snug">
                  {o.items.map((i, n) => (
                    <li key={n}><strong className="inline-block min-w-9">{i.quantity}×</strong>{i.name}
                      {i.modifiers.length > 0 && <span className="block ps-9 text-base text-white/80">{i.modifiers.map((m) => m.name).join("، ")}</span>}
                      {i.note && <span className="block ps-9 text-lg font-medium text-amber">{i.note}</span>}</li>
                  ))}
                </ul>
                {o.note && <p className="mx-4 mt-3 rounded-sm bg-amber px-3 py-2 text-lg font-medium text-ink">{o.note}</p>}
                <button type="button" disabled={busy} onClick={() => action.mutate({ name: "transition_order", args: { p_order: o.id, p_action: started ? "ready" : "start" } })}
                  className={cx("m-4 mt-5 flex min-h-14 items-center justify-center gap-2 rounded-sm text-xl font-semibold disabled:opacity-60", started ? "bg-ok text-white hover:bg-[#166534]" : "bg-white text-ink hover:bg-sand")}>
                  {busy && <Spinner />}{started ? "جاهز" : "بدء التحضير"}
                </button>
              </li>
            );
          })}
        </ul>
        {ready.length > 0 && (
          <section className="mt-8 border-t border-coal-line pt-4">
            <h2 className="text-lg text-white/75">جاهز وينتظر التسليم</h2>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-xl">{ready.map((o) => <li key={o.id}><strong>{o.number}</strong> <span className="text-white/75">{o.type === "dine_in" ? `طاولة ${o.table_label}` : "استلام"}</span></li>)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}
