"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Coins, Plus, Trash2, TrendingUp } from "lucide-react";
import { api, toast, useApi, confirmAction } from "@/lib/client";
import { formatDate, inr, num, today } from "@/lib/format";
import type { GoldRateRow } from "@/lib/types";
import { Badge, Card, EmptyState, ErrorNote, Field, Modal, PageHeader, SectionHead, Skeleton } from "@/components/ui";
import { TrendChart } from "@/components/charts";

type RatesResponse = {
  rates: GoldRateRow[];
  latest: { rate24: number; rate22: number; rate18: number; silver: number; diamond: number };
  trend: GoldRateRow[];
};

export default function MetalRatesPage() {
  const { data, loading, reload } = useApi<RatesResponse>("/api/gold-rates?limit=120");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    date: today(),
    rate24: "",
    rate22: "",
    rate18: "",
    silver: "",
    diamond: "",
  });

  function openForm() {
    setForm({
      date: today(),
      rate24: String(data?.latest.rate24 ?? ""),
      rate22: String(data?.latest.rate22 ?? ""),
      rate18: String(data?.latest.rate18 ?? ""),
      silver: String(data?.latest.silver ?? ""),
      diamond: String(data?.latest.diamond ?? ""),
    });
    setError(null);
    setOpen(true);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api("/api/gold-rates", {
        method: "POST",
        body: JSON.stringify({
          date: form.date,
          rate24: Number(form.rate24),
          rate22: Number(form.rate22),
          rate18: Number(form.rate18),
          silver: Number(form.silver),
          diamond: Number(form.diamond),
        }),
      });
      toast("Board rates updated — silver prices recalculated.");
      setOpen(false);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save rates.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: GoldRateRow) {
    if (!(await confirmAction(`Delete the rate entry for ${formatDate(row.date)}?`))) return;
    try {
      await api(`/api/gold-rates/${row.id}`, { method: "DELETE" });
      toast("Rate entry deleted.", "info");
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  const rates = data?.latest;
  const previous = data?.rates?.[1];
  const change = previous && rates ? ((rates.silver - previous.silver) / previous.silver) * 100 : 0;

  const cards = rates
    ? [
        { label: "925 silver", value: rates.silver, unit: "/ gram", tone: "accent" },
        { label: "999 fine silver", value: rates.silver * 1.06, unit: "/ gram" },
        { label: "24K gold (ref.)", value: rates.rate24, unit: "/ gram" },
        { label: "22K gold (ref.)", value: rates.rate22, unit: "/ gram" },
        { label: "18K gold (ref.)", value: rates.rate18, unit: "/ gram" },
      ]
    : [];

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Board Rates"
        title="Metal rates &amp; pricing board"
        description="A reference board for 925 and 999 silver. Selling prices are set per piece in inventory — these rates never overwrite them."
        actions={
          <button className="btn-primary" onClick={openForm}>
            <Plus className="h-4 w-4" /> Update rates
          </button>
        }
      />

      {loading && !data ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((card, i) => (
            <Card key={card.label} className={i === 0 ? "border-ink bg-ink p-4 text-white" : "p-4"}>
              <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${i === 0 ? "text-white/50" : "text-muted"}`}>{card.label}</p>
              <p className={`mt-2 font-display text-2xl ${i === 0 ? "text-gold-soft" : ""}`}>
                {inr(card.value, { decimals: i === 0 || i === 1 ? 0 : 0 })}
                <span className={`ml-1 font-sans text-[10px] ${i === 0 ? "text-white/40" : "text-muted"}`}>{card.unit}</span>
              </p>
              <div className="mt-1.5 flex items-center gap-1 text-[10px]">
                {i === 0 ? (
                  <span className={change >= 0 ? "text-emerald-300" : "text-red-300"}>
                    {change >= 0 ? <ArrowUpRight className="mr-0.5 inline h-3 w-3" /> : <ArrowDownRight className="mr-0.5 inline h-3 w-3" />}
                    {Math.abs(change).toFixed(2)}% vs previous
                  </span>
                ) : (
                  <span className={i === 0 ? "text-white/40" : "text-muted"}>
                    {data?.rates[0] ? formatDate(data.rates[0].date) : "—"}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionHead
            title="Silver rate movement"
            subtitle="Daily board rate per gram · last 60 entries"
            action={<Badge tone="gold"><TrendingUp className="h-3 w-3" /> 925 {rates ? inr(rates.silver, { decimals: 0 }) : "—"}</Badge>}
          />
          <div className="mt-4">
            {data?.trend?.length ? (
              <TrendChart
                data={data.trend.map((r) => ({
                  date: formatDate(r.date),
                  "925": r.silver,
                  "999": Math.round(r.silver * 1.06 * 100) / 100,
                }))}
                xKey="date"
                type="line"
                height={270}
                series={[
                  { key: "925", label: "925 Silver", color: "#B08D4F" },
                  { key: "999", label: "999 Silver", color: "#16130F" },
                ]}
                yFormatter={(v) => `₹${Math.round(v)}`}
              />
            ) : (
              <Skeleton className="h-64" />
            )}
          </div>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionHead title="How pricing responds" subtitle="Rates drive every computed price" />
          <ul className="mt-3 space-y-3">
            {[
              ["Reference only", "Rates are recorded for buying, quoting and reference — no selling price is recalculated."],
              ["925 silver", "The board rate per gram, recorded daily."],
              ["999 fine silver", "Derived as 925 × 1.06 for fine-silver quotes."],
              ["Historical sales", "Past invoices keep their recorded prices and costs."],
            ].map(([title, text]) => (
              <li key={title} className="flex gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gold-light text-gold-deep">
                  <Coins className="h-3 w-3" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold">{title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-3.5 overflow-hidden">
        <div className="px-4 pt-4 md:px-5">
          <SectionHead title="Rate history" subtitle="Maintained for auditing and pricing accuracy" />
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="border-y border-line bg-sand/40">
              <tr>
                <th className="th">Date</th>
                <th className="th text-right">925 silver / g</th>
                <th className="th text-right">999 / g</th>
                <th className="th text-right">24K / g</th>
                <th className="th text-right">22K / g</th>
                <th className="th text-right">18K / g</th>
                <th className="th text-right">925 change</th>
                <th className="th text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data?.rates.map((row, idx) => {
                const prev = data.rates[idx + 1];
                const diff = prev ? ((row.silver - prev.silver) / prev.silver) * 100 : 0;
                return (
                  <tr key={row.id} className="transition hover:bg-sand/40">
                    <td className="td">
                      <span className="font-medium">{formatDate(row.date, "long")}</span>
                      {idx === 0 && <Badge tone="green" dot>Current</Badge>}
                    </td>
                    <td className="td text-right font-semibold">{inr(row.silver, { decimals: 0 })}</td>
                    <td className="td text-right text-muted">{inr(row.silver * 1.06, { decimals: 0 })}</td>
                    <td className="td text-right text-muted">{inr(row.rate24)}</td>
                    <td className="td text-right text-muted">{inr(row.rate22)}</td>
                    <td className="td text-right text-muted">{inr(row.rate18)}</td>
                    <td className={`td text-right text-[11px] font-semibold ${diff >= 0 ? "text-emeraldx" : "text-wine"}`}>
                      {prev ? `${diff >= 0 ? "+" : ""}${num(diff, 2)}%` : "—"}
                    </td>
                    <td className="td text-right">
                      <button onClick={() => remove(row)} className="rounded-lg p-1.5 text-muted transition hover:bg-red-50 hover:text-wine" title="Delete row">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data?.rates.length && <EmptyState title="No rate history" description="Publish your first board rate to begin." />}
        </div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Update board rates"
        description="Saving a rate for an existing date overwrites that day's entry."
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Publish rates"}</button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <ErrorNote message={error} />}
          <Field label="Effective date">
            <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="925 silver / g" hint="Required — drives every silver price">
              <input type="number" step="0.5" className="input" value={form.silver} onChange={(e) => setForm({ ...form, silver: e.target.value })} />
            </Field>
            <Field label="Diamond / ct" hint="Optional average rate">
              <input type="number" className="input" value={form.diamond} onChange={(e) => setForm({ ...form, diamond: e.target.value })} />
            </Field>
          </div>
          <div className="rounded-xl border border-line bg-sand/40 p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Gold rates — reference only</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="24K / g">
                <input type="number" className="input" value={form.rate24} onChange={(e) => setForm({ ...form, rate24: e.target.value })} />
              </Field>
              <Field label="22K / g">
                <input type="number" className="input" value={form.rate22} onChange={(e) => setForm({ ...form, rate22: e.target.value })} />
              </Field>
              <Field label="18K / g">
                <input type="number" className="input" value={form.rate18} onChange={(e) => setForm({ ...form, rate18: e.target.value })} />
              </Field>
            </div>
          </div>
          <div className="rounded-xl bg-sand/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            999 fine silver is derived as 925 × 1.06. Gold rates are kept for reference and future use — your silver and imitation pieces never depend on them.
          </div>
        </div>
      </Modal>
    </div>
  );
}
