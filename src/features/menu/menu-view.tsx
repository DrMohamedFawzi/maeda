"use client";
import { Plus, Search, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, cx } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { imageUrl } from "@/lib/env";
import { categoryOpen, dayTimeIn, nextOpening } from "@/lib/hours";
import { TAG } from "@/lib/labels";
import { money } from "@/lib/money";
import { normalizeArabic } from "@/lib/search";
import type { MenuItem, PublicMenu } from "@/lib/types";
import { hydrateCart, priceOf, resolveCart, useCart } from "./cart";
import { CartPanel } from "./cart-panel";
import { ItemSheet } from "./item-sheet";
import { useAvailability } from "./use-availability";

export function MenuView({ menu, table }: { menu: PublicMenu; table?: { code: string; label: string; branchId: string } }) {
  const cart = useCart(menu.slug);
  const [branchId, setBranchId] = useState(table?.branchId ?? menu.branches[0]!.id);
  const branch = menu.branches.find((b) => b.id === branchId) ?? menu.branches[0]!;
  const { data: live, isError } = useAvailability(branch.id);
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = normalizeArabic(useDeferredValue(query));
  const [active, setActive] = useState(menu.categories[0]?.id);
  const tabs = useRef<HTMLDivElement>(null);

  const { setVisit } = cart;
  const setVisitRef = useRef(setVisit);
  useEffect(() => { setVisitRef.current = setVisit; });
  useEffect(() => {
    void Promise.resolve(hydrateCart()).then(() => setVisitRef.current({ branchId: branch.id, table: table ? { code: table.code, label: table.label } : null }));
  }, [branch.id, table]);

  const sections = useMemo(() => menu.categories
    .map((c) => ({ ...c, items: needle ? c.items.filter((i) => normalizeArabic(`${i.name} ${i.description}`).includes(needle)) : c.items }))
    .filter((c) => c.items.length), [menu, needle]);

  // تتبع القسم الظاهر لتعليم تبويبه
  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id.slice(2));
    }, { rootMargin: "-130px 0px -65% 0px" });
    document.querySelectorAll("[data-section]").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [sections]);
  useEffect(() => {
    const strip = tabs.current;
    const tab = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip && tab) strip.scrollBy({ left: tab.getBoundingClientRect().right - strip.getBoundingClientRect().right + 16, behavior: "smooth" });
  }, [active]);

  const unavailable = live?.unavailable ?? [];
  const resolved = resolveCart(cart.lines, menu, branch, unavailable);
  const closed = live && (!live.open || !live.accepting);
  const opening = live && !live.open ? nextOpening(branch.opening_hours, branch.timezone) : null;
  const blocked = closed ? (live.open ? "الطلبات متوقفة مؤقتًا" : "المطعم مغلق الآن") : undefined;

  return (
    <div className="mx-auto max-w-[72rem] pb-28 lg:pb-12">
      <header className="px-4 pb-5 pt-6 sm:px-6">
        <div className="flex items-center gap-4">
          {menu.logo_path && <Image src={imageUrl(menu.logo_path)} alt="" width={64} height={64} className="size-16 rounded-md object-cover" priority />}
          <div className="min-w-0 flex-1">
            <h1 className="text-title">{menu.name}</h1>
            <p className="text-[0.9375rem] text-ink-soft">{table ? `طاولة ${table.label}، ${branch.name}` : [branch.name, branch.address].filter(Boolean).join("، ")}</p>
          </div>
          {live && <Badge tone={closed ? "warn" : "ok"}>{!live.open ? "مغلق" : live.accepting ? "مفتوح" : "متوقف مؤقتًا"}</Badge>}
        </div>
        {menu.description && <p className="mt-3 max-w-[60ch] text-ink-soft">{menu.description}</p>}
        {closed && (
          <p role="status" className="mt-4 rounded-sm bg-amber-soft px-4 py-3 text-[0.9375rem] text-amber-ink">
            {live.open ? "المطبخ مشغول وأوقف استقبال الطلبات مؤقتًا. تصفّح القائمة وحاول بعد قليل." : `المطعم لا يستقبل طلبات الآن${opening ? `، ويفتح ${dayTimeIn(opening, branch.timezone)}` : ""}.`}
          </p>
        )}
        {isError && <p role="alert" className="mt-4 text-sm text-danger">تعذر تحديث حالة المطعم. تحقق من اتصالك.</p>}
        {!table && menu.branches.length > 1 && (
          <label className="mt-4 flex items-center gap-3 text-[0.9375rem]">
            الفرع
            <select value={branch.id} onChange={(e) => setBranchId(e.target.value)} className="h-11 flex-1 rounded-sm border border-line-strong bg-surface px-3 sm:max-w-xs">
              {menu.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </header>

      <div className="sticky top-0 z-10 border-y border-line bg-paper">
        <nav ref={tabs} aria-label="أقسام القائمة" className="no-bar relative flex gap-6 overflow-x-auto px-4 sm:px-6">
          {menu.categories.filter((c) => c.items.length).map((c) => (
            <a key={c.id} href={`#c-${c.id}`} aria-current={active === c.id || undefined}
              className={cx("flex min-h-12 items-center whitespace-nowrap border-b-2 font-medium", active === c.id ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink")}>
              {c.name}
            </a>
          ))}
        </nav>
      </div>

      <div className="grid gap-x-12 px-4 sm:px-6 lg:grid-cols-[1fr_22rem]">
        <main id="main">
          <div className="relative mt-5">
            <Search size={18} aria-hidden className="absolute start-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="ابحث في القائمة" placeholder="ابحث في القائمة"
              className="h-11 w-full rounded-sm border border-line-strong bg-surface pe-11 ps-10 [&::-webkit-search-cancel-button]:hidden" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث" className="absolute end-0 top-0 grid size-11 place-items-center text-ink-soft"><X size={18} /></button>}
          </div>

          {!sections.length && (
            <p className="py-16 text-center text-ink-soft">
              {needle ? <>لا أصناف مطابقة. <button type="button" className="font-medium text-brand underline" onClick={() => setQuery("")}>مسح البحث</button></> : "القائمة قيد الإعداد."}
            </p>
          )}

          {sections.map((c, s) => {
            const served = !live || categoryOpen(c.available_from, c.available_to, branch.timezone);
            return (
              <section key={c.id} id={`c-${c.id}`} data-section className="scroll-mt-14 pt-8">
                <h2 className="flex items-baseline justify-between gap-4 text-xl">
                  {c.name}
                  {c.available_from && <span className="text-sm font-normal text-ink-soft">من <span className="ltr">{c.available_from}</span> إلى <span className="ltr">{c.available_to}</span></span>}
                </h2>
                <ul className="mt-2 divide-y divide-line">
                  {c.items.map((item, i) => {
                    const out = unavailable.includes(item.id) || !served;
                    return (
                      <li key={item.id}>
                        <button type="button" disabled={out} onClick={() => setOpen(item)} aria-label={`${item.name}، ${money(priceOf(item, branch), menu.currency)}${out ? "، غير متوفر" : ""}`}
                          className="group flex w-full items-stretch gap-4 py-4 text-start disabled:cursor-not-allowed">
                          {item.image_path && (
                            <Image src={imageUrl(item.image_path)} alt="" width={128} height={96} loading={s === 0 && i < 4 ? "eager" : "lazy"}
                              className={cx("aspect-[4/3] w-28 shrink-0 self-start rounded-md bg-sand object-cover sm:w-32", out && "grayscale")} />
                          )}
                          <span className={cx("min-w-0 flex-1", out && "opacity-60")}>
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[1.0625rem] font-medium">
                              {item.name}
                              {item.tags.map((t) => <Badge key={t} tone={t === "popular" ? "warn" : "neutral"}>{TAG[t]}</Badge>)}
                            </span>
                            {item.description && <span className="mt-0.5 line-clamp-2 max-w-[52ch] text-[0.9375rem] text-ink-soft">{item.description}</span>}
                            <span className="mt-1 block font-semibold text-brand">{money(priceOf(item, branch), menu.currency)}</span>
                          </span>
                          {out ? <span className="self-center text-sm font-medium text-ink-soft">{served ? "نفد" : "خارج وقته"}</span>
                            : <span aria-hidden className="grid size-11 shrink-0 place-items-center self-center rounded-full bg-brand text-white transition-colors group-hover:bg-brand-dark"><Plus size={20} /></span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </main>

        <aside aria-label="السلة" className="hidden lg:block">
          <div className="sticky top-20 mt-5 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-md border border-line bg-surface p-5">
            <h2 className="text-lg">طلبك</h2>
            <CartPanel cart={resolved} branch={branch} currency={menu.currency} slug={menu.slug} blocked={blocked} onQuantity={cart.setQuantity} />
          </div>
        </aside>
      </div>

      <footer className="mt-12 border-t border-line px-4 pt-5 text-sm text-ink-soft sm:px-6">
        {branch.address}{branch.phone && <>، <a className="ltr underline" href={`tel:${branch.phone}`}>{branch.phone}</a></>}
        <span className="mt-1 block">القائمة والطلب عبر مائدة</span>
      </footer>

      {resolved.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <Button className="w-full !justify-between" onClick={() => setCartOpen(true)}>
            <span className="flex items-center gap-2"><ShoppingBag size={18} /> السلة ({resolved.count})</span>
            <span>{money(resolved.subtotal, menu.currency)}</span>
          </Button>
        </div>
      )}
      {cartOpen && (
        <Dialog title="طلبك" onClose={() => setCartOpen(false)}>
          <CartPanel cart={resolved} branch={branch} currency={menu.currency} slug={menu.slug} blocked={blocked} onQuantity={cart.setQuantity} />
        </Dialog>
      )}
      {open && (
        <ItemSheet item={open} price={priceOf(open, branch)} currency={menu.currency} blocked={blocked} onClose={() => setOpen(null)}
          onAdd={(line) => { cart.add(line); toast(`أضيف ${open.name}`); }} />
      )}
    </div>
  );
}
