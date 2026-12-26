import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const VARIANTS = {
  primary: "bg-brand text-white hover:bg-brand-dark active:bg-brand-dark",
  secondary: "bg-sand text-ink hover:bg-line active:bg-line",
  outline: "border border-line-strong bg-surface text-ink hover:bg-sand",
  ghost: "text-ink-soft hover:bg-sand hover:text-ink",
  danger: "border border-danger bg-surface text-danger hover:bg-brand-soft",
  dark: "bg-coal text-white hover:bg-coal-soft",
} as const;
type Variant = keyof typeof VARIANTS;

export const buttonClass = (variant: Variant = "primary", extra?: string) =>
  cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 text-[0.9375rem] font-medium transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 md:min-h-10", VARIANTS[variant], extra);

export function Spinner() {
  return <span aria-hidden className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

export function Button({ variant, busy, className, children, disabled, type = "button", ...rest }:
  ComponentProps<"button"> & { variant?: Variant; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonClass(variant, className)} {...rest}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}
export const ButtonLink = ({ variant, className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant }) => (
  <Link className={buttonClass(variant, className)} {...rest} />
);

const control = "w-full rounded-sm border border-line-strong bg-surface px-3 text-ink placeholder:text-ink-soft/70 aria-invalid:border-danger";

export function Field({ id, label, hint, error, children, className }:
  { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-[0.8125rem] text-ink-soft">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-[0.8125rem] font-medium text-danger">{error}</p>}
    </div>
  );
}
type Extra = { label: string; hint?: ReactNode; error?: string; wrap?: string };
const described = (id: string, hint: unknown, error?: string) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

export function Input({ label, hint, error, wrap, id, className, ...rest }: ComponentProps<"input"> & Extra & { id: string }) {
  return (
    <Field id={id} label={label} hint={hint} error={error} className={wrap}>
      <input id={id} name={id} aria-invalid={!!error || undefined} aria-describedby={described(id, hint, error)} className={cx(control, "h-11 md:h-10", className)} {...rest} />
    </Field>
  );
}
export function Textarea({ label, hint, error, wrap, id, className, ...rest }: ComponentProps<"textarea"> & Extra & { id: string }) {
  return (
    <Field id={id} label={label} hint={hint} error={error} className={wrap}>
      <textarea id={id} name={id} rows={3} aria-invalid={!!error || undefined} aria-describedby={described(id, hint, error)} className={cx(control, "py-2", className)} {...rest} />
    </Field>
  );
}
export function Select({ label, hint, error, wrap, id, className, ...rest }: ComponentProps<"select"> & Extra & { id: string }) {
  return (
    <Field id={id} label={label} hint={hint} error={error} className={wrap}>
      <select id={id} name={id} aria-invalid={!!error || undefined} aria-describedby={described(id, hint, error)} className={cx(control, "h-11 md:h-10", className)} {...rest} />
    </Field>
  );
}

export function Check({ label, hint, className, ...rest }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode; hint?: string }) {
  return (
    <label className={cx("flex min-h-11 cursor-pointer items-start gap-3 py-2 has-disabled:opacity-60", className)}>
      <input type="checkbox" className="mt-1 size-[1.125rem] shrink-0 accent-brand" {...rest} />
      <span>
        <span className="block text-[0.9375rem]">{label}</span>
        {hint && <span className="block text-[0.8125rem] text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

const TONES = {
  neutral: "bg-sand text-ink-soft", ok: "bg-ok-soft text-ok", busy: "bg-busy-soft text-busy", warn: "bg-amber-soft text-amber-ink", bad: "bg-brand-soft text-brand-dark",
} as const;
export type Tone = keyof typeof TONES;
export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-[0.8125rem] font-medium", TONES[tone])}>{children}</span>
);

export const Alert = ({ tone = "bad", children }: { tone?: Tone; children: ReactNode }) => (
  <div role={tone === "bad" ? "alert" : "status"} className={cx("rounded-sm px-4 py-3 text-[0.9375rem]", TONES[tone])}>{children}</div>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-md border border-dashed border-line-strong px-6 py-12 text-center">
    <p className="font-medium">{title}</p>
    {children && <div className="mt-2 text-[0.9375rem] text-ink-soft [&_a]:mt-3 [&_button]:mt-3">{children}</div>}
  </div>
);

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx("animate-pulse rounded-md bg-sand", className)} />;

export const PageHead = ({ title, children, note }: { title: string; note?: ReactNode; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div className="min-w-0">
      <h1 className="text-title">{title}</h1>
      {note && <p className="mt-1 max-w-[60ch] text-[0.9375rem] text-ink-soft">{note}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);
export const Panel = ({ title, children, className, note }: { title?: string; note?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx("min-w-0 rounded-md border border-line bg-surface p-4 sm:p-6", className)}>
    {title && <h2 className="text-lg">{title}</h2>}
    {note && <p className="mt-1 text-sm text-ink-soft">{note}</p>}
    {title ? <div className="mt-4">{children}</div> : children}
  </section>
);
