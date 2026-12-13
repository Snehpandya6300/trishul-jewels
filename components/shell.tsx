"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Boxes,
  Calculator,
  CircleDot,
  Gem,
  LayoutDashboard,
  LineChart,
  Menu,
  ReceiptText,
  Search,
  Settings as SettingsIcon,
  TrendingUp,
  Users,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
} from "lucide-react";
import { useApi } from "@/lib/client";
import { cls, inr } from "@/lib/format";
import type { Settings } from "@/lib/types";

const NAV = [
  { group: "Overview", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    group: "Jewellery",
    items: [
      { href: "/inventory", label: "Inventory", icon: Boxes },
      { href: "/catalog", label: "Jewellery Catalog", icon: Gem },
      { href: "/metal-rates", label: "Metal Rates", icon: TrendingUp },
    ],
  },
  {
    group: "Pricing",
    items: [
      { href: "/price-calculator", label: "Price Calculator", icon: Calculator },
      { href: "/ring-calculator", label: "Ring Calculator", icon: CircleDot },
    ],
  },
  {
    group: "Business",
    items: [
      { href: "/investments", label: "Investments", icon: LineChart },
      { href: "/sales", label: "Sales & Invoices", icon: ReceiptText },
      { href: "/customers", label: "Customers", icon: Users },
      { href: "/reports", label: "Reports & Analytics", icon: BarChart3 },
    ],
  },
  { group: "System", items: [{ href: "/settings", label: "Settings", icon: SettingsIcon }] },
];

type RatesResponse = {
  latest: { rate24: number; rate22: number; rate18: number; silver: number; diamond: number };
  trend: { date: string; rate24: number; silver: number }[];
};

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data } = useApi<RatesResponse>("/api/gold-rates?limit=2");
  const { data: settingsData } = useApi<{ settings: Settings }>("/api/settings");
  const profile = settingsData?.settings;
  const ownerName = profile?.ownerName?.trim() || "Sneh Pandya";
  const ownerCity = profile?.address?.split(",")[0]?.trim() || "Ahmedabad";
  const monogram = profile?.logoText?.trim() || "TJ";
  const initials =
    ownerName
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "TJ";
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);

  const rates = data?.latest;
  const trend = data?.trend ?? [];
  const delta =
    trend.length >= 2 && trend[0].silver > 0 ? ((trend[trend.length - 1].silver - trend[0].silver) / trend[0].silver) * 100 : 0;

  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/50 bg-gradient-to-br from-[#2a241d] to-[#16130f] font-display text-base text-gold-soft">
          {monogram}
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-[17px] leading-tight tracking-tight">Trishul Jewels</p>
          <p className="text-[9.5px] uppercase tracking-[0.22em] text-white/40">Business Suite</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        {NAV.map((group) => (
          <div key={group.group} className="mb-2.5">
            <p className="px-3 pb-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/30">{group.group}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cls(
                      "group relative flex items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13px] transition",
                      active ? "bg-white/[0.07] font-semibold text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white/90"
                    )}
                  >
                    {active && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-gold-soft" />}
                    <Icon className={cls("h-[15px] w-[15px] shrink-0", active ? "text-gold-soft" : "text-white/40 group-hover:text-gold-soft/80")} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mx-3 mb-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-white/45">
            <Sparkles className="h-3 w-3 text-gold-soft" /> Today&apos;s silver
          </span>
          <span className={cls("flex items-center gap-0.5 text-[10px] font-semibold", delta >= 0 ? "text-emerald-300" : "text-red-300")}>
            {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(delta).toFixed(1)}%
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-display text-xl text-gold-soft">{rates ? inr(rates.silver, { decimals: 0 }) : "—"}</span>
          <span className="text-[10px] text-white/40">/ g · 925</span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1 text-[9.5px] text-white/45">
          <div>
            <p className="text-white/30">999</p>
            <p className="font-semibold text-white/75">{rates ? inr(rates.silver * 1.06, { decimals: 0 }) : "—"}</p>
          </div>
          <div>
            <p className="text-white/30">24K</p>
            <p className="font-semibold text-white/75">{rates ? inr(rates.rate24) : "—"}</p>
          </div>
          <div>
            <p className="text-white/30">Imitation</p>
            <p className="font-semibold text-white/75">per piece</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 border-t border-white/10 px-4 py-3.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-gold-soft to-gold text-[11px] font-bold text-ink">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold text-white/90">{ownerName}</p>
          <p className="truncate text-[10px] text-white/40">Owner · {ownerCity}</p>
        </div>
        <Link href="/settings" className="rounded-md p-1.5 text-white/40 transition hover:bg-white/10 hover:text-white" aria-label="Settings">
          <SettingsIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-sand">
      {/* desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-[252px] lg:block">{sidebar}</aside>

      {/* mobile drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] shadow-lift animate-fadeUp">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg bg-white/10 p-1.5 text-white/70"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="lg:pl-[252px]">
        <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-sand/85 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 md:px-6">
            <button
              onClick={() => setOpen(true)}
              className="rounded-lg border border-line bg-white p-2 text-ink lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form
              className="relative hidden max-w-xs flex-1 md:block"
              onSubmit={(e) => {
                e.preventDefault();
                router.push(`/inventory?q=${encodeURIComponent(search)}`);
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item code or product…"
                className="w-full rounded-xl border border-line bg-white/70 py-2 pl-9 pr-3 text-xs outline-none transition placeholder:text-muted/70 focus:border-gold focus:bg-white focus:ring-4 focus:ring-gold/10"
              />
            </form>

            <div className="ml-auto flex items-center gap-2 md:gap-3">
              <div className="hidden items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 sm:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emeraldx" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">925 Silver</span>
                <span className="text-xs font-bold text-ink">{rates ? inr(rates.silver, { decimals: 0 }) : "—"}</span>
                <span className="text-[10px] text-muted">/g</span>
              </div>
              <div className="hidden text-right lg:block">
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Today</p>
                <p className="text-[11px] font-semibold">
                  {mounted
                    ? new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                    : "—"}
                </p>
              </div>
              <button className="relative rounded-xl border border-line bg-white p-2 text-ink transition hover:border-gold" aria-label="Notifications">
                <Bell className="h-4 w-4" />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-gold" />
              </button>
              <Link href="/sales?new=1" className="btn-primary btn-sm hidden sm:inline-flex">
                New sale
              </Link>
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gold/40 bg-gold-light text-[10px] font-bold text-ink">
                {initials}
              </div>
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-4rem)] px-4 py-5 md:px-6 md:py-7">{children}</main>
      </div>
    </div>
  );
}
