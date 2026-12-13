"use client";

import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Diamond,
  Gem,
  IndianRupee,
  Plus,
  ReceiptText,
  Scale,
  TrendingUp,
  Wallet,
  AlertTriangle,
} from "lucide-react";
import { useApi } from "@/lib/client";
import { ct, formatDate, gm, inr, num } from "@/lib/format";
import { Badge, Card, EmptyState, PageHeader, SectionHead, Skeleton, Stat, Thumb } from "@/components/ui";
import { Donut, Legend, TrendChart } from "@/components/charts";
import type { Product } from "@/lib/types";

type DashboardData = {
  stats: {
    stockValue: number;
    stockSellingValue: number;
    inventoryCost: number;
    totalItems: number;
    goldWeight: number;
    diamondWeight: number;
    investments: number;
    investmentValue: number;
    totalInvestment: number;
    invoices: number;
    revenue: number;
    paid: number;
    pending: number;
    gst: number;
    discount: number;
    profit: number;
    cogs: number;
    expenses: number;
    customers: number;
    revenueGrowth: number;
    profitGrowth: number;
  };
  monthly: { month: string; revenue: number; profit: number; cost: number; invoices: number }[];
  categoryValues: { category: string; value: number; items: number; gold: number }[];
  silverTrend: Record<string, number | string>[];
  bestSellers: { name: string; category: string; sku: string; image: string; qty: number; revenue: number; profit: number }[];
  recentSales: { id: number; invoice_no: string; date: string; customer_name: string; total: number; payment_status: string; item_count: number; profit: number }[];
  lowStock: Pick<Product, "id" | "sku" | "name" | "category" | "images" | "stock_qty" | "status" | "selling_price">[];
  recentProducts: Product[];
  latestRates: { rate24: number; rate22: number; rate18: number; silver: number; diamond: number };
};

export default function DashboardPage() {
  const { data, loading, error } = useApi<DashboardData>("/api/dashboard");

  if (loading && !data) {
    return (
      <div>
        <PageHeader eyebrow="Atelier Overview" title="Dashboard" description="Loading your jewellery business snapshot…" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <Card className="p-8 text-center text-sm text-wine">{error ?? "Dashboard data is unavailable."}</Card>;
  }

  const s = data.stats;
  const stockDelta = s.revenueGrowth;

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Atelier Overview"
        title="Business dashboard"
        description="Every gram, carat and rupee across your jewellery business — updated from live inventory, sales and investments."
        actions={
          <>
            <Link href="/reports" className="btn-ghost">
              <TrendingUp className="h-4 w-4" /> Reports
            </Link>
            <Link href="/sales?new=1" className="btn-primary">
              <Plus className="h-4 w-4" /> Record a sale
            </Link>
          </>
        }
      />

      {/* primary KPIs */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Jewellery stock value"
          value={inr(s.stockValue, { compact: true })}
          sub={`${inr(s.inventoryCost, { compact: true })} at cost`}
          icon={<Gem className="h-4 w-4" />}
          accent
        />
        <Stat
          label="Total revenue"
          value={inr(s.revenue, { compact: true })}
          sub={`${s.invoices} invoices · ${inr(s.paid, { compact: true })} collected`}
          icon={<IndianRupee className="h-4 w-4" />}
          delta={s.revenueGrowth}
        />
        <Stat
          label="Total profit"
          value={inr(s.profit, { compact: true })}
          sub={`${s.revenue > 0 ? ((s.profit / s.revenue) * 100).toFixed(1) : "0"}% realised margin`}
          icon={<TrendingUp className="h-4 w-4" />}
          delta={s.profitGrowth}
        />
        <Stat
          label="Pending payments"
          value={inr(s.pending, { compact: true })}
          sub="awaiting collection from clients"
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      {/* secondary strip */}
      <Card className="mt-3.5 grid grid-cols-2 divide-line sm:grid-cols-3 xl:grid-cols-6 xl:divide-x">
        {[
          { label: "Total stock items", value: num(s.totalItems, 0), icon: Boxes },
          { label: "Metal weight", value: gm(s.goldWeight), icon: Scale },
          { label: "Diamond weight", value: ct(s.diamondWeight), icon: Diamond },
          { label: "Total investment", value: inr(s.totalInvestment, { compact: true }), icon: Wallet },
          { label: "Total sales", value: `${s.invoices} invoices`, icon: ReceiptText },
          { label: "GST collected", value: inr(s.gst, { compact: true }), icon: IndianRupee },
        ].map((m) => (
          <div key={m.label} className="flex items-start gap-2.5 px-4 py-3.5">
            <m.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-deep" />
            <div className="min-w-0">
              <p className="text-[9.5px] uppercase leading-tight tracking-[0.1em] text-muted">{m.label}</p>
              <p className="mt-0.5 truncate text-[13px] font-bold">{m.value}</p>
            </div>
          </div>
        ))}
      </Card>

      {/* charts */}
      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionHead
            title="Sales & profit performance"
            subtitle="Invoiced revenue against realised profit · last 6 months"
            action={
              <div className="flex items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold" /> Revenue
                </span>
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-ink" /> Profit
                </span>
              </div>
            }
          />
          <div className="mt-4">
            <TrendChart
              data={data.monthly}
              xKey="month"
              height={264}
              series={[
                { key: "revenue", label: "Revenue", color: "#B08D4F", format: "currency" },
                { key: "profit", label: "Profit", color: "#16130F", format: "currency" },
              ]}
            />
          </div>
          <div className="mt-2 grid grid-cols-3 divide-x divide-line border-t border-line pt-3 text-center">
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">6-month revenue</p>
              <p className="mt-1 text-sm font-bold">{inr(data.monthly.reduce((a, m) => a + m.revenue, 0), { compact: true })}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">6-month profit</p>
              <p className="mt-1 text-sm font-bold text-emeraldx">
                {inr(data.monthly.reduce((a, m) => a + m.profit, 0), { compact: true })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Invoices</p>
              <p className="mt-1 text-sm font-bold">{data.monthly.reduce((a, m) => a + m.invoices, 0)}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionHead title="Inventory value" subtitle="Current market value by category" />
          <Donut
            data={data.categoryValues.map((c) => ({ name: c.category, value: c.value }))}
            height={196}
            centerValue={inr(s.stockValue, { compact: true })}
            centerLabel="in stock"
          />
          <div className="mt-1 max-h-[132px] space-y-1.5 overflow-y-auto pr-1">
            {data.categoryValues.slice(0, 6).map((c, i) => (
              <div key={c.category} className="flex items-center gap-2 text-[11px]">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: ["#B08D4F", "#16130F", "#D8BE8A", "#8C6C34", "#2F6B54", "#C9B79C"][i % 6] }}
                />
                <span className="flex-1 truncate text-muted">{c.category}</span>
                <span className="font-semibold">{inr(c.value, { compact: true })}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionHead
            title="Silver price movement"
            subtitle="Daily 925 and 999 board rates per gram · last 30 days"
            action={
              <div className="flex items-center gap-2">
                <Badge tone="gold">{inr(data.latestRates.silver, { decimals: 0 })}/g</Badge>
                <Link href="/metal-rates" className="text-[11px] font-semibold text-gold-deep hover:underline">
                  Update rates
                </Link>
              </div>
            }
          />
          <div className="mt-4">
            <TrendChart
              data={data.silverTrend}
              xKey="date"
              type="line"
              height={224}
              series={[
                { key: "925", label: "925 Silver", color: "#B08D4F" },
                { key: "999", label: "999 Silver", color: "#16130F" },
              ]}
            />
          </div>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionHead title="Best-selling pieces" subtitle="Ranked by revenue across all invoices" />
          <div className="mt-3 space-y-2.5">
            {data.bestSellers.length === 0 && <EmptyState title="No sales yet" description="Record your first sale to see best sellers." />}
            {data.bestSellers.map((p, i) => (
              <div key={p.sku} className="flex items-center gap-2.5">
                <span className="w-4 shrink-0 font-display text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
                <Thumb src={p.image} alt={p.name} className="h-10 w-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold">{p.name}</p>
                  <p className="text-[10px] text-muted">
                    {p.category} · {p.qty} sold
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[12px] font-bold">{inr(p.revenue, { compact: true })}</p>
                  <p className="text-[10px] text-emeraldx">+{inr(p.profit, { compact: true })}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-4 pt-4 md:px-5">
            <SectionHead title="Recent sales" subtitle="Latest invoices raised at the boutique" />
            <Link href="/sales" className="flex items-center gap-1 text-[11px] font-semibold text-gold-deep hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="border-y border-line bg-sand/50">
                <tr>
                  <th className="th">Invoice</th>
                  <th className="th">Customer</th>
                  <th className="th">Date</th>
                  <th className="th text-right">Profit</th>
                  <th className="th text-right">Amount</th>
                  <th className="th text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.recentSales.map((sale) => (
                  <tr key={sale.id} className="transition hover:bg-sand/40">
                    <td className="td">
                      <Link href={`/sales/${sale.id}/invoice`} className="font-semibold text-ink hover:text-gold-deep">
                        {sale.invoice_no}
                      </Link>
                      <p className="text-[10px] text-muted">{sale.item_count} item(s)</p>
                    </td>
                    <td className="td">{sale.customer_name}</td>
                    <td className="td whitespace-nowrap text-muted">{formatDate(sale.date)}</td>
                    <td className="td text-right text-emeraldx">{inr(sale.profit, { compact: true })}</td>
                    <td className="td text-right font-semibold">{inr(sale.total)}</td>
                    <td className="td text-right">
                      <Badge
                        tone={sale.payment_status === "Paid" ? "green" : sale.payment_status === "Partial" ? "gold" : "red"}
                        dot
                      >
                        {sale.payment_status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {data.recentSales.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState title="No invoices yet" description="Sales you record will appear here instantly." />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-3.5">
          <Card className="p-4 md:p-5">
            <SectionHead
              title="Low stock alerts"
              subtitle="Pieces that need replenishing"
              action={<AlertTriangle className="h-3.5 w-3.5 text-gold-deep" />}
            />
            <div className="mt-3 space-y-2">
              {data.lowStock.length === 0 && <p className="py-3 text-xs text-muted">Nothing needs replenishing yet.</p>}
              {data.lowStock.map((p) => (
                <Link
                  key={p.id}
                  href={`/inventory?q=${encodeURIComponent(p.sku)}`}
                  className="flex items-center gap-2.5 rounded-lg border border-transparent p-1.5 transition hover:border-line hover:bg-sand/50"
                >
                  <Thumb src={p.images[0]} alt={p.name} className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold">{p.name}</p>
                    <p className="text-[10px] text-muted">{p.sku}</p>
                  </div>
                  <Badge tone={p.stock_qty === 0 ? "red" : "gold"}>{p.stock_qty === 0 ? "Sold out" : `${p.stock_qty} left`}</Badge>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-4 md:p-5">
            <SectionHead
              title="Recently added"
              subtitle="Freshly catalogued pieces"
              action={
                <Link href="/catalog" className="text-[11px] font-semibold text-gold-deep hover:underline">
                  Catalog
                </Link>
              }
            />
            <div className="mt-3 space-y-2">
              {data.recentProducts.length === 0 && (
                <p className="py-3 text-xs text-muted">No pieces catalogued yet — add your first item in Inventory.</p>
              )}
              {data.recentProducts.map((p) => (
                <Link key={p.id} href={`/catalog?q=${encodeURIComponent(p.sku)}`} className="flex items-center gap-2.5">
                  <Thumb src={p.images[0]} alt={p.name} className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold">{p.name}</p>
                    <p className="text-[10px] text-muted">
                      {p.purity}
                      {p.net_gold_weight > 0 ? ` · ${gm(p.net_gold_weight)}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold">{inr(p.selling_price ?? 0, { compact: true })}</span>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-[10px] text-muted">
        <Gem className="h-3 w-3 text-gold" /> Figures are computed live from {s.totalItems} stocked pieces, {data.bestSellers.length ? "recorded invoices" : "inventory"} and {inr(s.investmentValue, { compact: true })} of investments.
        {stockDelta !== 0 && <span className="ml-1">Revenue moved {stockDelta > 0 ? "up" : "down"} {Math.abs(stockDelta).toFixed(1)}% month on month.</span>}
      </p>
    </div>
  );
}
