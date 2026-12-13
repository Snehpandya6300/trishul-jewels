"use client";

import { useState } from "react";
import { Coins, Gem, LineChart, Pencil, Plus, Trash2, TrendingUp, Wallet } from "lucide-react";
import { api, confirmAction, toast, useApi } from "@/lib/client";
import { cls, formatDate, inr, num, today } from "@/lib/format";
import type { Investment } from "@/lib/types";
import { Badge, Card, EmptyState, ErrorNote, Field, Modal, PageHeader, SectionHead, Spinner, Stat } from "@/components/ui";
import { Donut, Legend, TrendChart } from "@/components/charts";

type InvestmentsResponse = {
  investments: Investment[];
  summary: { invested: number; currentValue: number; unrealized: number; unrealizedPct: number; realized: number; count: number };
  byType: { type: string; invested: number; value: number }[];
  growth: { month: string; invested: number; value: number }[];
};

const TYPES = ["Silver", "Imitation Stock", "Precious Stones", "Finished Stock", "Packing & Display", "Gold", "Cash Investment"];
const UNITS: Record<string, string> = {
  Silver: "g",
  "Imitation Stock": "lot",
  "Precious Stones": "ct",
  "Finished Stock": "lot",
  "Packing & Display": "lump",
  Gold: "g",
  "Cash Investment": "lump",
};

type Form = {
  id: number | null;
  type: string;
  date: string;
  quantity: string;
  unit: string;
  purchase_rate: string;
  amount: string;
  current_rate: string;
  notes: string;
};

const empty = (): Form => ({
  id: null,
  type: "Silver",
  date: today(),
  quantity: "1000",
  unit: "g",
  purchase_rate: "",
  amount: "",
  current_rate: "",
  notes: "",
});

export default function InvestmentsPage() {
  const { data, loading, error, reload } = useApi<InvestmentsResponse>("/api/investments");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function openNew() {
    setForm(empty());
    setFormError(null);
    setOpen(true);
  }

  function openEdit(inv: Investment) {
    setForm({
      id: inv.id,
      type: inv.type,
      date: inv.date,
      quantity: String(inv.quantity),
      unit: inv.unit,
      purchase_rate: String(inv.purchase_rate),
      amount: String(inv.amount),
      current_rate: String(inv.current_rate),
      notes: inv.notes,
    });
    setFormError(null);
    setOpen(true);
  }

  async function save() {
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        type: form.type,
        date: form.date,
        quantity: Number(form.quantity) || 0,
        unit: form.unit,
        purchase_rate: Number(form.purchase_rate) || 0,
        amount: Number(form.amount) || Number(form.quantity) * Number(form.purchase_rate) || 0,
        current_rate: Number(form.current_rate) || Number(form.purchase_rate) || 0,
        notes: form.notes,
      };
      if (form.id) {
        await api(`/api/investments/${form.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast("Investment updated.");
      } else {
        await api("/api/investments", { method: "POST", body: JSON.stringify(payload) });
        toast("Investment recorded.");
      }
      setOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save the investment.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(inv: Investment) {
    if (!(await confirmAction(`Delete investment ${inv.code}?`))) return;
    try {
      await api(`/api/investments/${inv.id}`, { method: "DELETE" });
      toast("Investment removed.", "info");
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  const summary = data?.summary;
  const amountPreview =
    Number(form.amount) || (Number(form.quantity) || 0) * (Number(form.purchase_rate) || 0);

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Capital & Holdings"
        title="Investment management"
        description="Track silver stock, imitation lots, stones, packaging and cash — with live valuation and unrealised gains."
        actions={
          <button className="btn-primary" onClick={openNew}>
            <Plus className="h-4 w-4" /> Add investment
          </button>
        }
      />

      {loading && !data ? (
        <Spinner label="Valuing holdings…" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Stat label="Total invested" value={inr(summary?.invested ?? 0, { compact: true })} sub={`${summary?.count ?? 0} holdings`} icon={<Wallet className="h-4 w-4" />} accent />
            <Stat label="Current value" value={inr(summary?.currentValue ?? 0, { compact: true })} sub="at today's rates" icon={<TrendingUp className="h-4 w-4" />} />
            <Stat
              label="Unrealised P&L"
              value={inr(summary?.unrealized ?? 0, { compact: true })}
              sub={`${(summary?.unrealizedPct ?? 0) >= 0 ? "+" : ""}${num(summary?.unrealizedPct ?? 0, 1)}% on cost`}
              icon={<LineChart className="h-4 w-4" />}
              delta={summary?.unrealizedPct}
            />
            <Stat label="Realised profit" value={inr(summary?.realized ?? 0, { compact: true })} sub="booked from jewellery sales" icon={<Coins className="h-4 w-4" />} />
          </div>

          <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
            <Card className="p-4 md:p-5 xl:col-span-2">
              <SectionHead title="Investment growth" subtitle="Cumulative capital deployed vs current market value" />
              <div className="mt-4">
                {data?.growth.length ? (
                  <TrendChart
                    data={data.growth}
                    xKey="month"
                    height={260}
                    series={[
                      { key: "invested", label: "Invested", color: "#C9B79C", format: "currency" },
                      { key: "value", label: "Market value", color: "#B08D4F", format: "currency" },
                    ]}
                  />
                ) : (
                  <EmptyState title="No growth history yet" description="Add investments to build the growth curve." />
                )}
              </div>
            </Card>

            <Card className="p-4 md:p-5">
              <SectionHead title="Portfolio allocation" subtitle="Capital split by asset class" />
              <Donut
                data={(data?.byType ?? []).map((t) => ({ name: t.type, value: t.invested }))}
                centerValue={inr(summary?.invested ?? 0, { compact: true })}
                centerLabel="invested"
                height={200}
              />
              <div className="mt-2 space-y-1.5">
                {(data?.byType ?? []).map((t) => (
                  <div key={t.type} className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-gold" /> {t.type}
                    </span>
                    <span className="font-semibold">{inr(t.value, { compact: true })}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 border-t border-line pt-2.5">
                <Legend items={[{ label: "Total gain", value: inr(summary?.unrealized ?? 0), color: "#2F6B54" }]} />
              </div>
            </Card>
          </div>

          <Card className="mt-3.5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-5">
              <SectionHead title="Holdings & history" subtitle="Purchase rate, current rate and valuation for every holding" />
              <Badge tone="gold">{data?.investments.length ?? 0} records</Badge>
            </div>
            {error && <div className="p-4"><ErrorNote message={error} /></div>}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="border-y border-line bg-sand/40">
                  <tr>
                    <th className="th">Investment</th>
                    <th className="th">Type</th>
                    <th className="th">Date</th>
                    <th className="th text-right">Quantity</th>
                    <th className="th text-right">Purchase rate</th>
                    <th className="th text-right">Invested</th>
                    <th className="th text-right">Current rate</th>
                    <th className="th text-right">Market value</th>
                    <th className="th text-right">P&amp;L</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data?.investments.map((inv) => (
                    <tr key={inv.id} className="transition hover:bg-sand/40">
                      <td className="td">
                        <p className="font-semibold">{inv.code}</p>
                        <p className="max-w-[220px] truncate text-[10px] text-muted">{inv.notes || "—"}</p>
                      </td>
                      <td className="td"><Badge tone="gold">{inv.type}</Badge></td>
                      <td className="td whitespace-nowrap text-muted">{formatDate(inv.date)}</td>
                      <td className="td text-right">{num(inv.quantity, 2)} {inv.unit}</td>
                      <td className="td text-right">{inr(inv.purchase_rate)}</td>
                      <td className="td text-right font-semibold">{inr(inv.amount)}</td>
                      <td className="td text-right">{inr(inv.current_rate)}</td>
                      <td className="td text-right font-semibold">{inr(inv.current_value)}</td>
                      <td className="td text-right">
                        <p className={cls("font-semibold", inv.pnl >= 0 ? "text-emeraldx" : "text-wine")}>{inr(inv.pnl)}</p>
                        <p className={cls("text-[10px]", inv.pnl_pct >= 0 ? "text-emeraldx" : "text-wine")}>
                          {inv.pnl_pct >= 0 ? "+" : ""}{num(inv.pnl_pct, 1)}%
                        </p>
                      </td>
                      <td className="td text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(inv)} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => remove(inv)} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-wine" title="Delete">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data?.investments.length && <EmptyState title="No investments recorded" description="Add your first gold, diamond or stock investment." />}
            </div>
          </Card>
        </>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Edit investment" : "Record an investment"}
        description="Quantities and rates drive the live valuation of your portfolio."
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : form.id ? "Save changes" : "Add investment"}</button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && <ErrorNote message={formError} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Investment type">
              <select
                className="input"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value, unit: UNITS[e.target.value] ?? "g" })}
              >
                {TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Investment date">
              <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label={`Quantity (${form.unit})`}>
              <input type="number" step="0.01" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </Field>
            <Field label="Unit">
              <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </Field>
            <Field label="Purchase rate (₹ per unit)">
              <input type="number" className="input" value={form.purchase_rate} onChange={(e) => setForm({ ...form, purchase_rate: e.target.value })} />
            </Field>
            <Field label="Total amount (₹)" hint={`Auto: ${inr(amountPreview)}`}>
              <input type="number" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder={String(Math.round(amountPreview))} />
            </Field>
            <Field label="Current market rate (₹ per unit)">
              <input type="number" className="input" value={form.current_rate} onChange={(e) => setForm({ ...form, current_rate: e.target.value })} placeholder="Same as purchase" />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Bars, certificates, parcel details…" />
            </Field>
          </div>
          <div className="rounded-xl bg-sand px-3 py-2.5 text-[11px] text-muted">
            Market value will be calculated as <span className="font-semibold text-ink">quantity × current rate</span>. Attachments are noted in the holdings record.
          </div>
        </div>
      </Modal>
      <span className="hidden"><Gem className="h-4 w-4" /></span>
    </div>
  );
}
