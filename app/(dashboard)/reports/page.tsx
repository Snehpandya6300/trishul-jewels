"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Plus, Printer, Trash2, TrendingUp, Wallet, Receipt, Percent } from "lucide-react";
import { api, downloadFile, toast, useApi, confirmAction } from "@/lib/client";
import { cls, formatDate, gm, inr, num, pct, today } from "@/lib/format";
import { Badge, Card, EmptyState, Field, PageHeader, SectionHead, Spinner, Stat } from "@/components/ui";
import { Donut, TrendChart } from "@/components/charts";

type ReportsData = {
  range: { from: string; to: string };
  summary: {
    invoices: number; gross: number; discount: number; gst: number; revenue: number; paid: number; pending: number;
    cogs: number; profit: number; marginPct: number; expenses: number; netProfit: number; units: number;
    goldSold: number; avgInvoice: number; stockValue: number; stockCost: number; stockGold: number; stockDiamond: number;
  };
  daily: { date: string; revenue: number; profit: number; invoices: number }[];
  monthly: { month: string; revenue: number; profit: number; gst: number; invoices: number; cogs: number }[];
  byCategory: { category: string; qty: number; revenue: number; profit: number; gold: number }[];
  byProduct: { name: string; sku: string; category: string; qty: number; revenue: number; profit: number; cost: number; margin: number }[];
  byPayment: { method: string; amount: number; count: number }[];
  tax: { ym: string; taxable: number; gst: number; invoices: number }[];
  stock: { sku: string; name: string; category: string; purity: string; qty: number; gold: number; diamond: number; market_value: number; cost: number; date_added: string; status: string }[];
  unsold: { sku: string; name: string; category: string; qty: number; cost: number; date_added: string; days_held: number }[];
  purchases: { sku: string; name: string; category: string; purity: string; stock_qty: number; purchase_price: number; date_added: string }[];
  goldWeight: { category: string; gold: number; diamond: number; stone: number; items: number }[];
  investments: { type: string; invested: number; value: number }[];
  customers: { name: string; invoices: number; revenue: number }[];
};

type Expense = { id: number; date: string; category: string; description: string; amount: number };

const presets = [
  { key: "month", label: "This month" },
  { key: "30", label: "Last 30 days" },
  { key: "quarter", label: "This quarter" },
  { key: "year", label: "This year" },
  { key: "all", label: "All time" },
];

function rangeFor(key: string) {
  const now = new Date();
  const year = now.getFullYear();
  switch (key) {
    case "month":
      return { from: `${year}-${String(now.getMonth() + 1).padStart(2, "0")}-01`, to: today() };
    case "30": {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      return { from: d.toISOString().slice(0, 10), to: today() };
    }
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return { from: `${year}-${String(q + 1).padStart(2, "0")}-01`, to: today() };
    }
    case "all":
      return { from: "2000-01-01", to: today() };
    default:
      return { from: `${year}-01-01`, to: today() };
  }
}

export default function ReportsPage() {
  const [preset, setPreset] = useState("year");
  const [range, setRange] = useState(rangeFor("year"));
  const { data, loading, reload } = useApi<ReportsData>(`/api/reports?from=${range.from}&to=${range.to}`, [range.from, range.to]);
  const { data: expenseData, reload: reloadExpenses } = useApi<{ expenses: Expense[]; total: number; byCategory: { category: string; amount: number }[] }>("/api/expenses");
  const [expenseForm, setExpenseForm] = useState({ date: today(), category: "Operations", description: "", amount: "" });
  const [savingExpense, setSavingExpense] = useState(false);

  const summary = data?.summary;
  const dailyChart = useMemo(() => (data && data.daily.length <= 45 ? data.daily.map((d) => ({ label: formatDate(d.date), Revenue: d.revenue, Profit: d.profit })) : []), [data]);

  function applyPreset(key: string) {
    setPreset(key);
    setRange(rangeFor(key));
  }

  async function addExpense() {
    if (!Number(expenseForm.amount)) return toast("Enter an expense amount.", "error");
    setSavingExpense(true);
    try {
      await api("/api/expenses", { method: "POST", body: JSON.stringify({ ...expenseForm, amount: Number(expenseForm.amount) }) });
      toast("Expense recorded.");
      setExpenseForm({ date: today(), category: "Operations", description: "", amount: "" });
      await Promise.all([reloadExpenses(), reload()]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not add expense", "error");
    } finally {
      setSavingExpense(false);
    }
  }

  async function deleteExpense(id: number) {
    if (!(await confirmAction("Delete this expense entry?"))) return;
    await api(`/api/expenses?id=${id}`, { method: "DELETE" });
    await Promise.all([reloadExpenses(), reload()]);
    toast("Expense deleted.", "info");
  }

  function exportExcel() {
    if (!data) return;
    const wb = XLSX.utils.book_new();
    const summaryRows = Object.entries({
      "Period": `${formatDate(data.range.from)} to ${formatDate(data.range.to)}`,
      "Invoices": data.summary.invoices,
      "Gross sales": data.summary.gross,
      "Discounts": data.summary.discount,
      "GST collected": data.summary.gst,
      "Revenue (incl. GST)": data.summary.revenue,
      "Cost of goods sold": data.summary.cogs,
      "Realised profit": data.summary.profit,
      "Profit margin %": data.summary.marginPct,
      "Expenses": data.summary.expenses,
      "Net profit": data.summary.netProfit,
      "Stock market value": data.summary.stockValue,
      "Stock cost": data.summary.stockCost,
      "Metal in stock (g)": data.summary.stockGold,
      "Diamond in stock (ct)": data.summary.stockDiamond,
    }).map(([Metric, Value]) => ({ Metric, Value }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), "Summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.monthly), "Monthly sales");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.daily), "Daily sales");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.byProduct), "Product-wise");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.byCategory), "Category-wise");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.stock), "Stock valuation");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.tax), "GST summary");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.unsold), "Unsold stock");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.purchases), "Purchase history");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.investments), "Investments");
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    downloadFile(`trishul-jewels-reports-${range.from}-to-${range.to}.xlsx`, out, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    toast("Report workbook exported.");
  }

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Business Intelligence"
        title="Reports &amp; analytics"
        description="Sales, profit, stock valuation, metal weight, tax and investment reporting — with Excel and PDF export."
        actions={
          <>
            <button className="btn-ghost" onClick={exportExcel}><FileSpreadsheet className="h-4 w-4" /> Excel</button>
            <button className="btn-ghost no-print" onClick={() => window.print()}><Printer className="h-4 w-4" /> PDF</button>
            <button className="btn-primary" onClick={() => window.print()}><Download className="h-4 w-4" /> Export report</button>
          </>
        }
      />

      <Card className="no-print mb-3.5 flex flex-wrap items-end gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.key}
              onClick={() => applyPreset(p.key)}
              className={cls(
                "rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition",
                preset === p.key ? "border-ink bg-ink text-white" : "border-line bg-white text-muted hover:border-gold hover:text-gold-deep"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-end gap-1.5">
          <Field label="From"><input type="date" className="input py-1.5 text-xs" value={range.from} onChange={(e) => { setPreset("custom"); setRange((r) => ({ ...r, from: e.target.value })); }} /></Field>
          <Field label="To"><input type="date" className="input py-1.5 text-xs" value={range.to} onChange={(e) => { setPreset("custom"); setRange((r) => ({ ...r, to: e.target.value })); }} /></Field>
        </div>
      </Card>

      {loading && !data ? (
        <Spinner label="Compiling reports…" />
      ) : !data ? (
        <EmptyState title="No report data" description="Pick a different date range." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Stat label="Revenue" value={inr(summary?.revenue ?? 0, { compact: true })} sub={`${summary?.invoices ?? 0} invoices · avg ${inr(summary?.avgInvoice ?? 0, { compact: true })}`} icon={<TrendingUp className="h-4 w-4" />} accent />
            <Stat label="Realised profit" value={inr(summary?.profit ?? 0, { compact: true })} sub={`${num(summary?.marginPct ?? 0, 1)}% margin`} icon={<Percent className="h-4 w-4" />} />
            <Stat label="GST collected" value={inr(summary?.gst ?? 0, { compact: true })} sub={`${summary?.units ?? 0} pieces sold`} icon={<Receipt className="h-4 w-4" />} />
            <Stat label="Net profit" value={inr(summary?.netProfit ?? 0, { compact: true })} sub={`after ${inr(summary?.expenses ?? 0, { compact: true })} expenses`} icon={<Wallet className="h-4 w-4" />} />
          </div>

          <div className="mt-3.5 grid gap-3.5 xl:grid-cols-3">
            <Card className="p-4 md:p-5 xl:col-span-2">
              <SectionHead title="Sales performance" subtitle="Monthly revenue and realised profit in the selected period" />
              <div className="mt-4">
                <TrendChart
                  data={data.monthly}
                  xKey="month"
                  type="bar"
                  height={260}
                  series={[
                    { key: "revenue", label: "Revenue", color: "#B08D4F", format: "currency" },
                    { key: "profit", label: "Profit", color: "#16130F", format: "currency" },
                  ]}
                />
              </div>
            </Card>
            <Card className="p-4 md:p-5">
              <SectionHead title="Category mix" subtitle="Revenue share by jewellery category" />
              <Donut
                data={data.byCategory.map((c) => ({ name: c.category, value: c.revenue }))}
                centerValue={inr(summary?.revenue ?? 0, { compact: true })}
                centerLabel="revenue"
                height={196}
              />
              <div className="mt-2 space-y-1">
                {data.byCategory.slice(0, 5).map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-muted">{c.category}</span>
                    <span className="font-semibold">{inr(c.revenue, { compact: true })}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {dailyChart.length > 0 && (
            <Card className="mt-3.5 p-4 md:p-5">
              <SectionHead title="Daily sales" subtitle="Revenue and profit by transaction date" />
              <div className="mt-4">
                <TrendChart
                  data={dailyChart}
                  xKey="label"
                  height={220}
                  series={[
                    { key: "Revenue", label: "Revenue", color: "#B08D4F", format: "currency" },
                    { key: "Profit", label: "Profit", color: "#16130F", format: "currency" },
                  ]}
                />
              </div>
            </Card>
          )}

          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Product-wise sales" subtitle="Best performing pieces in this period" /></div>
              <div className="mt-3 max-h-[330px] overflow-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-sand/95 backdrop-blur">
                    <tr><th className="th py-2">Piece</th><th className="th py-2 text-center">Qty</th><th className="th py-2 text-right">Revenue</th><th className="th py-2 text-right">Profit</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.byProduct.map((p) => (
                      <tr key={p.sku}>
                        <td className="td py-2"><p className="text-[11.5px] font-semibold">{p.name}</p><p className="text-[9.5px] text-muted">{p.sku} · {p.category}</p></td>
                        <td className="td py-2 text-center">{p.qty}</td>
                        <td className="td py-2 text-right">{inr(p.revenue)}</td>
                        <td className="td py-2 text-right text-emeraldx">{inr(p.profit)}</td>
                      </tr>
                    ))}
                    {!data.byProduct.length && <tr><td colSpan={4} className="td text-center text-muted">No sales in this range.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Tax summary (GST)" subtitle="Taxable value and tax collected by month" /></div>
              <div className="mt-3 max-h-[330px] overflow-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-sand/95 backdrop-blur">
                    <tr><th className="th py-2">Month</th><th className="th py-2 text-center">Invoices</th><th className="th py-2 text-right">Taxable</th><th className="th py-2 text-right">GST</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.tax.map((t) => (
                      <tr key={t.ym}>
                        <td className="td py-2">{new Date(`${t.ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</td>
                        <td className="td py-2 text-center">{t.invoices}</td>
                        <td className="td py-2 text-right">{inr(t.taxable)}</td>
                        <td className="td py-2 text-right font-semibold">{inr(t.gst)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr className="bg-sand/60"><td className="td py-2 font-semibold" colSpan={3}>Total GST</td><td className="td py-2 text-right font-bold">{inr(summary?.gst ?? 0)}</td></tr></tfoot>
                </table>
              </div>
            </Card>
          </div>

          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-3">
            <Card className="p-4 md:p-5">
              <SectionHead title="Metal weight report" subtitle="Net silver held by category" />
              <div className="mt-3 space-y-2">
                {data.goldWeight.map((g) => (
                  <div key={g.category}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted">{g.category}</span>
                      <span className="font-semibold">{gm(g.gold)}</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (g.gold / Math.max(1, summary?.stockGold ?? 1)) * 100)}%` }} />
                    </div>
                  </div>
                ))}
                <div className="flex justify-between border-t border-line pt-2 text-[11px]"><span className="font-semibold">Total metal</span><span className="font-bold">{gm(summary?.stockGold ?? 0)}</span></div>
                <div className="flex justify-between text-[11px]"><span className="text-muted">Total diamonds</span><span className="font-semibold">{num(summary?.stockDiamond ?? 0, 2)} ct</span></div>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Payment collection" subtitle="Split by method" /></div>
              <div className="mt-2 divide-y divide-line">
                {data.byPayment.map((p) => (
                  <div key={p.method} className="flex items-center justify-between px-4 py-2.5 text-[11.5px]">
                    <div><p className="font-semibold">{p.method}</p><p className="text-[10px] text-muted">{p.count} invoices</p></div>
                    <p className="font-bold">{inr(p.amount)}</p>
                  </div>
                ))}
                {!data.byPayment.length && <p className="px-4 py-4 text-[11px] text-muted">No payments in range.</p>}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Investment report" subtitle="Capital and market value" /></div>
              <div className="mt-2 divide-y divide-line">
                {data.investments.map((i) => (
                  <div key={i.type} className="px-4 py-2.5">
                    <div className="flex justify-between text-[11.5px]"><span className="font-semibold">{i.type}</span><span>{inr(i.value, { compact: true })}</span></div>
                    <div className="mt-0.5 flex justify-between text-[10px]"><span className="text-muted">invested {inr(i.invested, { compact: true })}</span><span className={i.value >= i.invested ? "text-emeraldx" : "text-wine"}>{pct(i.invested > 0 ? ((i.value - i.invested) / i.invested) * 100 : 0)}</span></div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="mt-3.5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <SectionHead title="Stock valuation" subtitle="Live market value of every piece on hand" />
              <Badge tone="gold">{inr(summary?.stockValue ?? 0, { compact: true })}</Badge>
            </div>
            <div className="mt-3 max-h-[360px] overflow-auto">
              <table className="w-full min-w-[720px]">
                <thead className="sticky top-0 bg-sand/95 backdrop-blur">
                  <tr><th className="th py-2">Piece</th><th className="th py-2">Category</th><th className="th py-2 text-center">Qty</th><th className="th py-2 text-right">Metal</th><th className="th py-2 text-right">Cost</th><th className="th py-2 text-right">Selling value</th><th className="th py-2 text-right">Gain</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.stock.map((s) => (
                    <tr key={s.sku}>
                      <td className="td py-2"><p className="text-[11.5px] font-semibold">{s.name}</p><p className="text-[9.5px] text-muted">{s.sku} · {s.purity}</p></td>
                      <td className="td py-2 text-[11px] text-muted">{s.category}</td>
                      <td className="td py-2 text-center">{s.qty}</td>
                      <td className="td py-2 text-right">{gm(s.gold)}</td>
                      <td className="td py-2 text-right">{inr(s.cost)}</td>
                      <td className="td py-2 text-right font-semibold">{inr(s.market_value)}</td>
                      <td className={cls("td py-2 text-right", s.market_value >= s.cost ? "text-emeraldx" : "text-wine")}>{inr(s.market_value - s.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-3.5 grid gap-3.5 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Unsold & slow-moving stock" subtitle="Pieces with no recorded sale, oldest first" /></div>
              <div className="mt-3 max-h-[300px] overflow-auto">
                <table className="w-full">
                  <thead className="sticky top-0 bg-sand/95 backdrop-blur"><tr><th className="th py-2">Piece</th><th className="th py-2 text-center">Qty</th><th className="th py-2 text-right">Days held</th><th className="th py-2 text-right">Cost</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {data.unsold.slice(0, 20).map((u) => (
                      <tr key={u.sku}>
                        <td className="td py-2"><p className="text-[11.5px] font-semibold">{u.name}</p><p className="text-[9.5px] text-muted">{u.sku}</p></td>
                        <td className="td py-2 text-center">{u.qty}</td>
                        <td className="td py-2 text-right">{u.days_held}</td>
                        <td className="td py-2 text-right">{inr(u.cost)}</td>
                      </tr>
                    ))}
                    {!data.unsold.length && <tr><td colSpan={4} className="td text-center text-muted">Every piece has sold at least once.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="px-4 pt-4"><SectionHead title="Top customers" subtitle="Lifetime value within this period" /></div>
              <div className="mt-2 divide-y divide-line">
                {data.customers.map((c, i) => (
                  <div key={c.name} className="flex items-center gap-2.5 px-4 py-2.5">
                    <span className="w-4 font-display text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1"><p className="truncate text-[11.5px] font-semibold">{c.name}</p><p className="text-[10px] text-muted">{c.invoices} invoices</p></div>
                    <p className="text-[11.5px] font-bold">{inr(c.revenue, { compact: true })}</p>
                  </div>
                ))}
                {!data.customers.length && <p className="px-4 py-4 text-[11px] text-muted">No customer sales in range.</p>}
              </div>
            </Card>
          </div>

          <Card className="no-print mt-3.5 p-4 md:p-5">
            <SectionHead title="Operating expenses" subtitle="Rent, salaries, marketing and hallmarking — deducted from realised profit" action={<Badge tone="neutral">{inr(expenseData?.total ?? 0, { compact: true })} booked</Badge>} />
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Field label="Date"><input type="date" className="input" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} /></Field>
              <Field label="Category">
                <select className="input" value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>
                  {["Operations", "Marketing", "Payroll", "Packaging", "Insurance", "Hallmarking"].map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Description" className="lg:col-span-2"><input className="input" value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="What was this expense for?" /></Field>
              <div className="flex items-end gap-2">
                <Field label="Amount (₹)" className="flex-1"><input type="number" className="input" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} /></Field>
                <button className="btn-primary mb-0.5 px-3" onClick={addExpense} disabled={savingExpense} aria-label="Add expense"><Plus className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="mt-3 max-h-[220px] overflow-auto rounded-xl border border-line">
              <table className="w-full">
                <thead className="sticky top-0 bg-sand/95"><tr><th className="th py-2">Date</th><th className="th py-2">Category</th><th className="th py-2">Description</th><th className="th py-2 text-right">Amount</th><th className="th py-2"></th></tr></thead>
                <tbody className="divide-y divide-line">
                  {expenseData?.expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="td py-2 text-[11px] text-muted">{formatDate(e.date)}</td>
                      <td className="td py-2"><Badge>{e.category}</Badge></td>
                      <td className="td py-2 text-[11.5px]">{e.description || "—"}</td>
                      <td className="td py-2 text-right font-semibold">{inr(e.amount)}</td>
                      <td className="td py-2 text-right"><button onClick={() => deleteExpense(e.id)} className="rounded p-1 text-muted hover:text-wine"><Trash2 className="h-3.5 w-3.5" /></button></td>
                    </tr>
                  ))}
                  {!expenseData?.expenses.length && <tr><td colSpan={5} className="td text-center text-muted">No expenses recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Gross sales", inr(summary?.gross ?? 0)],
              ["Discounts given", inr(summary?.discount ?? 0)],
              ["Cost of goods sold", inr(summary?.cogs ?? 0)],
              ["Metal sold", gm(summary?.goldSold ?? 0)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-white/60 px-3 py-2.5">
                <p className="text-[9.5px] uppercase tracking-[0.12em] text-muted">{label}</p>
                <p className="mt-0.5 text-[13px] font-bold">{value}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
