"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Eye,
  FileText,
  IndianRupee,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
  CreditCard,
} from "lucide-react";
import { api, confirmAction, toast, useApi } from "@/lib/client";
import { PAYMENT_METHODS, PAYMENT_STATUSES, cls, formatDate, gm, inr, num, today } from "@/lib/format";
import type { Customer, Product, Settings } from "@/lib/types";
import {
  Badge,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Modal,
  PageHeader,
  SearchBox,
  SectionHead,
  Spinner,
  Stat,
  Thumb,
} from "@/components/ui";

type SaleRow = {
  id: number;
  invoice_no: string;
  date: string;
  customer_name: string;
  contact: string;
  subtotal: number;
  discount: number;
  gst_pct: number;
  gst_amount: number;
  total: number;
  payment_method: string;
  payment_status: string;
  paid_amount: number;
  profit: number;
  item_count: number;
  total_qty: number;
};

type SalesResponse = {
  sales: SaleRow[];
  summary: { revenue: number; invoices: number; pending: number; profit: number; gst: number };
};

type Line = { key: string; product_id: number; qty: number; selling_price: number; discount: number; stock: number };

export default function SalesPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [paymentSale, setPaymentSale] = useState<SaleRow | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new")) setNewOpen(true);
  }, []);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    return p.toString();
  }, [q, status, from, to]);

  const { data, loading, reload } = useApi<SalesResponse>(`/api/sales?${query}`);

  async function remove(sale: SaleRow) {
    if (!(await confirmAction(`Delete invoice ${sale.invoice_no}? Sold stock will be returned to inventory.`))) return;
    try {
      await api(`/api/sales/${sale.id}`, { method: "DELETE" });
      toast("Invoice deleted and stock restored.", "info");
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Boutique Ledger"
        title="Sales &amp; invoices"
        description="Record multi-piece invoices, collect payments and see the true profit on every sale — using the original purchase cost."
        actions={
          <button className="btn-primary" onClick={() => setNewOpen(true)}>
            <Plus className="h-4 w-4" /> New invoice
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Total revenue" value={inr(data?.summary.revenue ?? 0, { compact: true })} sub={`${data?.summary.invoices ?? 0} invoices`} icon={<IndianRupee className="h-4 w-4" />} accent />
        <Stat label="Actual profit" value={inr(data?.summary.profit ?? 0, { compact: true })} sub="net of purchase cost" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="Collected" value={inr((data?.summary.revenue ?? 0) - (data?.summary.pending ?? 0), { compact: true })} sub="payments received" icon={<Wallet className="h-4 w-4" />} />
        <Stat label="Pending payments" value={inr(data?.summary.pending ?? 0, { compact: true })} sub="balance to collect" icon={<CreditCard className="h-4 w-4" />} />
      </div>

      <Card className="mt-3.5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search invoice, customer or phone…" className="w-full sm:w-72" />
          <select className="input w-auto py-2 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All payments</option>
            {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <div className="flex items-center gap-1.5">
            <input type="date" className="input w-auto py-2 text-xs" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
            <span className="text-[11px] text-muted">to</span>
            <input type="date" className="input w-auto py-2 text-xs" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </div>
          <p className="ml-auto text-[11px] text-muted">{loading ? "Loading…" : `${data?.sales.length ?? 0} invoices`}</p>
        </div>

        {loading && !data ? (
          <Spinner label="Loading invoices…" />
        ) : !data?.sales.length ? (
          <EmptyState icon={<ReceiptText className="h-5 w-5" />} title="No invoices found" description="Record a sale to create your first invoice." action={<button className="btn-primary btn-sm" onClick={() => setNewOpen(true)}>New invoice</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px]">
              <thead className="border-b border-line bg-sand/40">
                <tr>
                  <th className="th">Invoice</th>
                  <th className="th">Customer</th>
                  <th className="th">Date</th>
                  <th className="th text-center">Items</th>
                  <th className="th text-right">Net sales</th>
                  <th className="th text-right">GST</th>
                  <th className="th text-right">Invoice total</th>
                  <th className="th text-right">Profit</th>
                  <th className="th">Payment</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.sales.map((sale) => (
                  <tr key={sale.id} className="transition hover:bg-sand/40">
                    <td className="td">
                      <p className="font-semibold">{sale.invoice_no}</p>
                      <p className="text-[10px] text-muted">{sale.payment_method}</p>
                    </td>
                    <td className="td">
                      <p className="text-[12.5px]">{sale.customer_name}</p>
                      <p className="text-[10px] text-muted">{sale.contact}</p>
                    </td>
                    <td className="td whitespace-nowrap text-muted">{formatDate(sale.date)}</td>
                    <td className="td text-center">{sale.item_count}</td>
                    <td className="td text-right">{inr(sale.subtotal - sale.discount)}</td>
                    <td className="td text-right text-muted">{inr(sale.gst_amount)}</td>
                    <td className="td text-right font-bold">{inr(sale.total)}</td>
                    <td className="td text-right">
                      <p className={cls("font-semibold", sale.profit >= 0 ? "text-emeraldx" : "text-wine")}>{inr(sale.profit)}</p>
                      <p className="text-[10px] text-muted">
                        {sale.subtotal - sale.discount > 0 ? `${((sale.profit / (sale.subtotal - sale.discount)) * 100).toFixed(1)}%` : "—"}
                      </p>
                    </td>
                    <td className="td">
                      <Badge tone={sale.payment_status === "Paid" ? "green" : sale.payment_status === "Partial" ? "gold" : "red"} dot>
                        {sale.payment_status}
                      </Badge>
                      {sale.paid_amount < sale.total && (
                        <p className="mt-0.5 text-[10px] text-wine">{inr(sale.total - sale.paid_amount)} due</p>
                      )}
                    </td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setDetailId(sale.id)} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Profit breakdown">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <Link href={`/sales/${sale.id}/invoice`} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Invoice">
                          <Printer className="h-3.5 w-3.5" />
                        </Link>
                        <button onClick={() => setPaymentSale(sale)} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Update payment">
                          <CreditCard className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => remove(sale)} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-wine" title="Delete invoice">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <NewSaleModal open={newOpen} onClose={() => setNewOpen(false)} onSaved={() => { setNewOpen(false); void reload(); }} />
      <SaleDetail saleId={detailId} onClose={() => setDetailId(null)} />
      <PaymentModal sale={paymentSale} onClose={() => setPaymentSale(null)} onSaved={() => { setPaymentSale(null); void reload(); }} />
      <p className="mt-5 text-[10px] leading-relaxed text-muted">
        Profit uses the purchase cost captured when each piece entered inventory. Updating today&apos;s metal rates never changes historical invoice profits.
      </p>
    </div>
  );
}

/* ------------------------------ new invoice ------------------------------ */

function NewSaleModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { data: productsData } = useApi<{ products: Product[] }>("/api/products?sort=name_asc");
  const { data: customerData } = useApi<{ customers: Customer[] }>("/api/customers");
  const { data: settingsData } = useApi<{ settings: Settings }>("/api/settings");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [contact, setContact] = useState("");
  const [date, setDate] = useState(today());
  const [discount, setDiscount] = useState("0");
  const [gstPct, setGstPct] = useState("3");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  const [paidAmount, setPaidAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setLines([]);
      setCustomerId("");
      setCustomerName("");
      setContact("");
      setDate(today());
      setDiscount("0");
      setGstPct(String(settingsData?.settings.gstPct ?? 3));
      setPaymentMethod("Cash");
      setPaymentStatus("Paid");
      setPaidAmount("");
      setNotes("");
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settingsData?.settings.gstPct]);

  const inStock = (productsData?.products ?? []).filter((p) => p.stock_qty > 0);

  function addLine() {
    const first = inStock.find((p) => !lines.some((l) => l.product_id === p.id)) ?? inStock[0];
    if (!first) return setError("No stocked products available to sell.");
    setLines((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${prev.length}`,
        product_id: first.id,
        qty: 1,
        selling_price: Math.round(first.selling_price ?? 0),
        discount: 0,
        stock: first.stock_qty,
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        if (patch.product_id) {
          const p = inStock.find((x) => x.id === Number(patch.product_id));
          return { ...l, ...patch, stock: p?.stock_qty ?? 1, selling_price: Math.round(p?.selling_price ?? 0), qty: 1 };
        }
        return { ...l, ...patch };
      })
    );
  }

  const itemNet = lines.reduce((s, l) => s + l.selling_price * l.qty - l.discount, 0);
  const invoiceDiscount = Math.min(Number(discount) || 0, itemNet);
  const taxable = Math.max(0, itemNet - invoiceDiscount);
  const gstAmount = taxable * ((Number(gstPct) || 0) / 100);
  const total = taxable + gstAmount;
  const effectivePaid = paymentStatus === "Paid" ? total : paymentStatus === "Pending" ? 0 : Number(paidAmount) || 0;

  async function submit() {
    if (!customerName.trim() && !customerId) return setError("Enter or select a customer.");
    if (!lines.length) return setError("Add at least one jewellery piece to the invoice.");
    if (lines.some((l) => l.qty > l.stock)) return setError("One of the selected quantities exceeds available stock.");
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ sale: { id: number; invoice_no: string } }>("/api/sales", {
        method: "POST",
        body: JSON.stringify({
          date,
          customer_id: customerId ? Number(customerId) : null,
          customer_name: customerName,
          contact,
          discount: invoiceDiscount,
          gst_pct: Number(gstPct) || 0,
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          paid_amount: effectivePaid,
          notes,
          items: lines.map((l) => ({
            product_id: l.product_id,
            qty: l.qty,
            selling_price: l.selling_price,
            discount: l.discount,
          })),
        }),
      });
      toast(`Invoice ${res.sale.invoice_no} recorded — stock updated.`);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record the sale.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="New invoice"
      description="Multiple pieces, one invoice — inventory and profit update automatically."
      footer={
        <>
          <div className="flex w-full items-center justify-between text-left sm:mr-auto sm:block sm:w-auto">
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Invoice total</p>
            <p className="font-display text-xl">{inr(total)}</p>
          </div>
          <button className="btn-ghost flex-1 sm:flex-none" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1 sm:flex-none" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Record sale"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorNote message={error} />}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Select customer" className="lg:col-span-2">
            <select
              className="input"
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                const c = customerData?.customers.find((x) => x.id === Number(e.target.value));
                if (c) { setCustomerName(c.name); setContact(c.phone); }
              }}
            >
              <option value="">Walk-in / new customer</option>
              {customerData?.customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
            </select>
          </Field>
          <Field label="Customer name" required>
            <input className="input" value={customerName} onChange={(e) => { setCustomerName(e.target.value); setCustomerId(""); }} />
          </Field>
          <Field label="Contact number">
            <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} />
          </Field>
          <Field label="Sale date">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Payment method">
            <select className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Payment status">
            <select className="input" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
              {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {paymentStatus === "Partial" && (
            <Field label="Amount received (₹)">
              <input type="number" className="input" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder={String(Math.round(total / 2))} />
            </Field>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHead title="Jewellery pieces" subtitle="Prices default to the live computed selling price — adjust as negotiated" />
            <button className="btn-ghost btn-sm whitespace-nowrap" onClick={addLine}><Plus className="h-3.5 w-3.5" /> Add item</button>
          </div>

          <div className="mt-2.5 space-y-2">
            {lines.length === 0 && (
              <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
                <p className="text-xs text-muted">No items yet. Add a piece from stock to start the invoice.</p>
                <button className="btn-primary btn-sm mt-3" onClick={addLine}><Plus className="h-3.5 w-3.5" /> Add jewellery</button>
              </div>
            )}
            {lines.map((line) => {
              const product = productsData?.products.find((p) => p.id === line.product_id);
              return (
                <div key={line.key} className="rounded-xl border border-line bg-white p-3">
                  <div className="flex items-start gap-2.5">
                    {product && <Thumb src={product.images[0]} alt={product.name} className="h-11 w-11 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <select
                        className="input px-2.5 py-2 text-[13px] sm:px-2 sm:py-1.5 sm:text-[11.5px]"
                        value={line.product_id}
                        onChange={(e) => updateLine(line.key, { product_id: Number(e.target.value) })}
                      >
                        {inStock.map((p) => (
                          <option key={p.id} value={p.id}>{p.sku} — {p.name} ({p.stock_qty} left)</option>
                        ))}
                      </select>
                      <p className="mt-1 text-[10px] leading-snug text-muted">
                        {product
                          ? `${product.purity}${product.net_gold_weight > 0 ? ` · ${gm(product.net_gold_weight)}` : " · per piece"} · cost ${inr(product.purchase_price)}`
                          : ""}
                      </p>
                    </div>
                    <button className="shrink-0 rounded-lg p-2 text-muted hover:bg-red-50 hover:text-wine" onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))} aria-label="Remove line">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    <Field label="Qty">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={line.stock}
                        className="input px-2.5 py-2 sm:px-2 sm:py-1.5"
                        value={line.qty}
                        onChange={(e) => updateLine(line.key, { qty: Math.max(1, Math.min(line.stock, Number(e.target.value) || 1)) })}
                      />
                    </Field>
                    <Field label="Price (₹)">
                      <input type="number" inputMode="numeric" className="input px-2.5 py-2 sm:px-2 sm:py-1.5" value={line.selling_price} onChange={(e) => updateLine(line.key, { selling_price: Number(e.target.value) || 0 })} />
                    </Field>
                    <Field label="Discount (₹)">
                      <input type="number" inputMode="numeric" className="input px-2.5 py-2 sm:px-2 sm:py-1.5" value={line.discount} onChange={(e) => updateLine(line.key, { discount: Number(e.target.value) || 0 })} />
                    </Field>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
                    <span className="text-[10px] uppercase tracking-[0.12em] text-muted">Line total</span>
                    <span className="text-[13px] font-bold">{inr(line.selling_price * line.qty - line.discount)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Invoice notes">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gift wrapping, delivery, remarks…" />
          </Field>
          <div className="rounded-xl border border-line bg-sand/60 p-3.5">
            <div className="flex justify-between text-[11px]"><span className="text-muted">Items net</span><span>{inr(itemNet)}</span></div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-muted">Invoice discount</span>
              <input type="number" inputMode="numeric" className="w-24 rounded-lg border border-line bg-white px-2 py-1.5 text-right text-[13px] sm:w-20 sm:rounded sm:px-1.5 sm:py-0.5 sm:text-[11px]" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-muted">GST %</span>
              <input type="number" inputMode="decimal" step="0.1" className="w-24 rounded-lg border border-line bg-white px-2 py-1.5 text-right text-[13px] sm:w-20 sm:rounded sm:px-1.5 sm:py-0.5 sm:text-[11px]" value={gstPct} onChange={(e) => setGstPct(e.target.value)} />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px]"><span className="text-muted">GST amount</span><span>{inr(gstAmount)}</span></div>
            <div className="mt-2 flex justify-between border-t border-line pt-2 text-[12px] font-bold"><span>Invoice total</span><span>{inr(total)}</span></div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------ sale detail ------------------------------ */

function SaleDetail({ saleId, onClose }: { saleId: number | null; onClose: () => void }) {
  const { data, loading } = useApi<{
    sale: SaleRow & { notes: string; gst_pct: number };
    items: {
      id: number; name: string; sku: string; image: string; category: string; qty: number; purchase_cost: number;
      selling_price: number; discount: number; gst_amount: number; net_sales: number; profit: number; gold_weight: number; purity: string;
    }[];
  }>(saleId ? `/api/sales/${saleId}` : null);

  const totals = useMemo(() => {
    const items = data?.items ?? [];
    const cost = items.reduce((s, i) => s + i.purchase_cost * i.qty, 0);
    const gross = items.reduce((s, i) => s + i.selling_price * i.qty - i.discount, 0);
    const netSales = items.reduce((s, i) => s + i.net_sales, 0);
    const profit = items.reduce((s, i) => s + i.profit, 0);
    return { cost, gross, netSales, profit, margin: cost > 0 ? (profit / cost) * 100 : 0 };
  }, [data]);

  return (
    <Modal
      open={Boolean(saleId)}
      onClose={onClose}
      size="lg"
      title={data ? `Profit analysis · ${data.sale.invoice_no}` : "Profit analysis"}
      description={data ? `${data.sale.customer_name} · ${formatDate(data.sale.date, "long")}` : ""}
      footer={data ? <Link href={`/sales/${data.sale.id}/invoice`} className="btn-primary"><FileText className="h-4 w-4" /> Open invoice</Link> : null}
    >
      {loading || !data ? (
        <Spinner />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-ink bg-ink p-4 text-white">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Actual selling price</p>
                <p className="mt-1 font-display text-xl">{inr(totals.gross)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Total product cost</p>
                <p className="mt-1 font-display text-xl">{inr(totals.cost)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Actual profit</p>
                <p className="mt-1 font-display text-xl text-gold-soft">{inr(totals.profit)}</p>
                <p className="text-[10px] text-emerald-300">{num(totals.margin, 1)}% return on cost</p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px]">
              <thead className="bg-sand/60">
                <tr>
                  <th className="th py-2">Piece</th>
                  <th className="th py-2 text-right">Purchase cost</th>
                  <th className="th py-2 text-right">Sold at</th>
                  <th className="th py-2 text-right">Discount</th>
                  <th className="th py-2 text-right">Net sales</th>
                  <th className="th py-2 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="td py-2">
                      <div className="flex items-center gap-2">
                        <Thumb src={item.image} alt={item.name} className="h-8 w-8 shrink-0" />
                        <div>
                          <p className="text-[11.5px] font-semibold">{item.name}</p>
                          <p className="text-[10px] text-muted">{item.sku} · {item.qty} pc</p>
                        </div>
                      </div>
                    </td>
                    <td className="td py-2 text-right">{inr(item.purchase_cost * item.qty)}</td>
                    <td className="td py-2 text-right">{inr(item.selling_price * item.qty)}</td>
                    <td className="td py-2 text-right text-muted">{inr(item.discount)}</td>
                    <td className="td py-2 text-right">{inr(item.net_sales)}</td>
                    <td className={cls("td py-2 text-right font-semibold", item.profit >= 0 ? "text-emeraldx" : "text-wine")}>{inr(item.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Invoice breakdown</p>
              <dl className="mt-2 space-y-1.5 text-[11.5px]">
                {[
                  ["Item subtotal", data.sale.subtotal],
                  ["Discount given", -data.sale.discount],
                  ["Taxable value", data.sale.subtotal - data.sale.discount],
                  [`GST collected @ ${num(data.sale.gst_pct, 1)}%`, data.sale.gst_amount],
                  ["Invoice total", data.sale.total],
                  ["Amount received", data.sale.paid_amount],
                  ["Balance due", data.sale.total - data.sale.paid_amount],
                ].map(([label, value]) => (
                  <div key={String(label)} className="flex justify-between border-b border-line pb-1">
                    <dt className="text-muted">{label}</dt>
                    <dd className={cls("font-medium", Number(value) < 0 && "text-wine")}>{inr(Number(value))}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-xl border border-gold/30 bg-gold-light/25 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-deep">Profit formula</p>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Actual profit = net sales revenue (excluding tax) − product cost.
                <br />
                Profit % = profit ÷ product cost × 100.
              </p>
              <div className="mt-2.5 rounded-lg border border-gold/20 bg-white/70 px-2.5 py-2 text-[11.5px]">
                <div className="flex justify-between"><span className="text-muted">Net sales excl. tax</span><span className="font-semibold">{inr(totals.netSales)}</span></div>
                <div className="mt-1 flex justify-between"><span className="text-muted">Less product cost</span><span className="font-semibold">−{inr(totals.cost)}</span></div>
                <div className="mt-1 flex justify-between border-t border-gold/20 pt-1"><span className="font-semibold">Actual profit</span><span className="font-bold text-emeraldx">{inr(totals.profit)}</span></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------ payment modal ------------------------------ */

function PaymentModal({ sale, onClose, onSaved }: { sale: SaleRow | null; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState("Paid");
  const [paid, setPaid] = useState("");
  const [method, setMethod] = useState("Cash");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (sale) {
      setStatus(sale.payment_status);
      setPaid(String(sale.paid_amount));
      setMethod(sale.payment_method);
    }
  }, [sale]);

  async function save() {
    if (!sale) return;
    setSaving(true);
    try {
      await api(`/api/sales/${sale.id}`, {
        method: "PATCH",
        body: JSON.stringify({ payment_status: status, paid_amount: Number(paid) || 0, payment_method: method }),
      });
      toast("Payment updated.");
      onSaved();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(sale)}
      onClose={onClose}
      size="sm"
      title="Update payment"
      description={sale ? `${sale.invoice_no} · ${inr(sale.total)} invoice` : ""}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save payment"}</button>
        </>
      }
    >
      {sale && (
        <div className="space-y-3">
          <Field label="Payment status">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              {PAYMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Amount received (₹)">
            <input type="number" className="input" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={String(sale.total)} />
          </Field>
          <Field label="Payment method">
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <p className="text-[11px] text-muted">Balance after this update: {inr(Math.max(0, sale.total - (Number(paid) || 0)))}</p>
        </div>
      )}
    </Modal>
  );
}
