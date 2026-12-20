"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X, UploadCloud, ImagePlus, Search, Loader2 } from "lucide-react";
import { cls } from "@/lib/format";
import { fileToDataUrl, toast, type ToastKind } from "@/lib/client";

/* ------------------------------- layout ------------------------------- */

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cls("card", className)}>{children}</div>;
}

export function SectionHead({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cls("flex flex-wrap items-start justify-between gap-3", className)}>
      <div>
        <h2 className="font-display text-lg tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title mt-1.5">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ------------------------------- atoms ------------------------------- */

const tones: Record<string, string> = {
  green: "border-emerald-200 bg-emerald-50 text-emeraldx",
  gold: "border-gold/30 bg-gold-light/60 text-gold-deep",
  red: "border-red-200 bg-red-50 text-wine",
  neutral: "border-line bg-sand text-muted",
  dark: "border-ink bg-ink text-white",
  blue: "border-sky-200 bg-sky-50 text-sky-800",
};

export function Badge({ children, tone = "neutral", dot }: { children: ReactNode; tone?: string; dot?: boolean }) {
  return (
    <span className={cls("chip", tones[tone] ?? tones.neutral)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  icon,
  delta,
  accent = false,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  icon?: ReactNode;
  delta?: number;
  accent?: boolean;
}) {
  return (
    <div className={cls("card group relative overflow-hidden p-4 transition hover:shadow-lift md:p-5", accent && "bg-ink text-white")}>
      <div className="flex items-start justify-between gap-3">
        <p className={cls("text-[11px] font-semibold uppercase tracking-[0.14em]", accent ? "text-white/55" : "text-muted")}>{label}</p>
        {icon && (
          <span
            className={cls(
              "flex h-8 w-8 items-center justify-center rounded-lg border",
              accent ? "border-white/15 bg-white/5 text-gold-soft" : "border-line bg-sand text-gold-deep"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className={cls("mt-3 font-display text-[26px] leading-none tracking-tight md:text-[28px]", accent ? "text-white" : "text-ink")}>
        {value}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {typeof delta === "number" && (
          <span
            className={cls(
              "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
              delta >= 0 ? "bg-emerald-50 text-emeraldx" : "bg-red-50 text-wine",
              accent && (delta >= 0 ? "bg-emerald-400/15 text-emerald-200" : "bg-red-400/15 text-red-200")
            )}
          >
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}%
          </span>
        )}
        {sub && <span className={cls("text-[11px]", accent ? "text-white/50" : "text-muted")}>{sub}</span>}
      </div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
      <Loader2 className="h-4 w-4 animate-spin" /> {label ?? "Loading…"}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cls("skeleton rounded-lg", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-sand text-gold-deep">
        {icon ?? <Search className="h-5 w-5" />}
      </div>
      <p className="font-display text-base">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-wine">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

/* ------------------------------- modal ------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  const widths = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl", xl: "max-w-6xl" };

  // Render the popup on document.body so page animations (which keep a
  // transform on the page wrapper) cannot push it off screen.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 md:items-center md:p-6">
      <div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cls(
          "relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-white shadow-lift md:max-h-[90vh] md:rounded-2xl",
          widths[size]
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" />
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 pb-3.5 pt-3 sm:px-5 sm:pb-4 sm:pt-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg tracking-tight sm:text-xl">{title}</h3>
            {description && <p className="mt-0.5 text-[11.5px] leading-snug text-muted sm:text-xs">{description}</p>}
          </div>
          <button onClick={onClose} className="-mr-1 shrink-0 rounded-lg p-2 text-muted transition hover:bg-sand hover:text-ink" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-sand/60 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------- fields ------------------------------- */

export function Field({
  label,
  hint,
  children,
  className,
  required,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cls("block", className)}>
      <span className="label">
        {label} {required && <span className="text-gold">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[10.5px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div className={cls("inline-flex rounded-xl border border-line bg-white p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cls(
            "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
            value === o.value ? "bg-ink text-white" : "text-muted hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cls("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Search…"}
        className="input pl-9"
      />
    </div>
  );
}

/* ---------------------------- image upload ---------------------------- */

export function ImageUploader({
  images,
  onChange,
  max = 5,
}: {
  images: string[];
  onChange: (images: string[]) => void;
  max?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const next: string[] = [];
      for (const file of Array.from(files).slice(0, max - images.length)) {
        if (!file.type.startsWith("image/")) continue;
        next.push(await fileToDataUrl(file));
      }
      onChange([...images, ...next]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed", "error");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {images.map((src, idx) => (
          <div key={idx} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-sand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`Product ${idx + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(images.filter((_, i) => i !== idx))}
              className="absolute right-1 top-1 rounded-md bg-ink/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-3 w-3" />
            </button>
            {idx === 0 && (
              <span className="absolute bottom-1 left-1 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-ink">
                Cover
              </span>
            )}
          </div>
        ))}
        {images.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-sand/60 text-muted transition hover:border-gold hover:text-gold-deep"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            <span className="text-[10px] font-semibold">{busy ? "Uploading" : "Add photo"}</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted">
        <UploadCloud className="h-3 w-3" /> JPG or PNG · up to {max} photos · first photo is the cover
      </p>
    </div>
  );
}

/* ------------------------------- toasts ------------------------------- */

export function ToastHost() {
  const [items, setItems] = useState<{ id: number; message: string; kind: ToastKind }[]>([]);

  useEffect(() => {
    function handler(e: Event) {
      const detail = (e as CustomEvent<{ message: string; kind: ToastKind; id: number }>).detail;
      setItems((prev) => [...prev, detail].slice(-4));
      setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== detail.id)), 3800);
    }
    window.addEventListener("trishul-toast", handler);
    return () => window.removeEventListener("trishul-toast", handler);
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          className={cls(
            "pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white px-3.5 py-3 text-sm shadow-lift animate-fadeUp",
            item.kind === "error" ? "border-red-200" : item.kind === "info" ? "border-line" : "border-emerald-200"
          )}
        >
          {item.kind === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-wine" />
          ) : item.kind === "info" ? (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emeraldx" />
          )}
          <span className="text-[13px] leading-snug text-ink">{item.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- images ------------------------------- */

export function Thumb({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return (
    <div className={cls("relative overflow-hidden rounded-lg border border-line bg-sand", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-gold/60">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M6 8l6-5 6 5-6 12L6 8z" />
          </svg>
        </div>
      )}
    </div>
  );
}
