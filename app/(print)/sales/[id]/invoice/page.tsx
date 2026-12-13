"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { api } from "@/lib/client";
import { formatDate, inr, num } from "@/lib/format";
import type { Settings } from "@/lib/types";

type InvoiceData = {
  sale: {
    id: number; invoice_no: string; date: string; customer_name: string; contact: string; subtotal: number;
    discount: number; gst_pct: number; gst_amount: number; total: number; payment_method: string;
    payment_status: string; paid_amount: number; notes: string;
  };
  items: { id: number; name: string; sku: string; image: string; qty: number; gold_weight: number; purity: string; selling_price: number; discount: number; gst_amount: number; net_sales: number; purchase_cost: number }[];
  customer: { address: string; email: string; phone: string } | null;
  settings: Settings;
};

export default function InvoicePage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<InvoiceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<InvoiceData>(`/api/sales/${params.id}`)
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Invoice not found"));
  }, [params.id]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sand p-6">
        <div className="card p-8 text-center">
          <p className="text-sm text-wine">{error}</p>
          <Link href="/sales" className="btn-primary btn-sm mt-4">Back to sales</Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="flex min-h-screen items-center justify-center bg-sand text-sm text-muted">Preparing invoice…</div>;
  }

  const { sale, items, customer, settings } = data;
  const taxable = sale.subtotal - sale.discount;
  const balance = sale.total - sale.paid_amount;

  return (
    <div className="min-h-screen bg-sand px-4 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-2">
        <Link href="/sales" className="btn-ghost btn-sm"><ArrowLeft className="h-3.5 w-3.5" /> Back to sales</Link>
        <div className="flex gap-2">
          <button className="btn-primary btn-sm" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print / Save PDF</button>
        </div>
      </div>

      <div className="print-sheet mx-auto max-w-3xl border border-line bg-white p-8 shadow-card print:max-w-none print:border-0 print:shadow-none">
        <div className="flex items-start justify-between gap-6 border-b border-line pb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-gold/40 bg-sand font-display text-lg text-gold-deep">
                {settings.logoText || "AJ"}
              </div>
              <div>
                <p className="font-display text-2xl leading-tight">{settings.businessName}</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-gold">{settings.tagline}</p>
              </div>
            </div>
            <p className="mt-4 max-w-[260px] text-[10.5px] leading-relaxed text-muted">{settings.address}</p>
            <p className="mt-1 text-[10.5px] text-muted">{settings.phone} · {settings.email}</p>
            <p className="text-[10.5px] text-muted">GSTIN: {settings.gstin}</p>
          </div>
          <div className="text-right">
            <p className="font-display text-xl">TAX INVOICE</p>
            <p className="mt-1 text-[11px] font-semibold">{sale.invoice_no}</p>
            <p className="text-[10.5px] text-muted">{formatDate(sale.date, "long")}</p>
            <span className={`mt-2 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
              sale.payment_status === "Paid" ? "border-emerald-200 bg-emerald-50 text-emeraldx" : sale.payment_status === "Partial" ? "border-gold/30 bg-gold-light/60 text-gold-deep" : "border-red-200 bg-red-50 text-wine"
            }`}>
              {sale.payment_status}
            </span>
          </div>
        </div>

        <div className="grid gap-6 py-5 sm:grid-cols-2">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">Billed to</p>
            <p className="mt-1 text-[13px] font-semibold">{sale.customer_name}</p>
            {customer?.address && <p className="mt-0.5 max-w-[240px] text-[10.5px] leading-relaxed text-muted">{customer.address}</p>}
            <p className="text-[10.5px] text-muted">{sale.contact || customer?.phone || ""}</p>
            {customer?.email && <p className="text-[10.5px] text-muted">{customer.email}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">Payment</p>
            <p className="mt-1 text-[11px]">{sale.payment_method}</p>
            <p className="text-[10.5px] text-muted">Received {inr(sale.paid_amount)}</p>
            {balance > 0 && <p className="text-[10.5px] font-semibold text-wine">Balance due {inr(balance)}</p>}
          </div>
        </div>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-y border-line bg-sand/60">
              <th className="px-2 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">#</th>
              <th className="px-2 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Description</th>
              <th className="px-2 py-2 text-right text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Weight</th>
              <th className="px-2 py-2 text-center text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Qty</th>
              <th className="px-2 py-2 text-right text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Rate</th>
              <th className="px-2 py-2 text-right text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id} className="border-b border-line/70">
                <td className="px-2 py-2.5 text-[10.5px] text-muted">{String(idx + 1).padStart(2, "0")}</td>
                <td className="px-2 py-2.5">
                  <p className="text-[11.5px] font-semibold">{item.name}</p>
                  <p className="text-[9.5px] text-muted">{item.sku} · {item.purity}</p>
                </td>
                <td className="px-2 py-2.5 text-right text-[10.5px] text-muted">{item.gold_weight > 0 ? `${num(item.gold_weight, 2)} g` : "—"}</td>
                <td className="px-2 py-2.5 text-center text-[10.5px]">{item.qty}</td>
                <td className="px-2 py-2.5 text-right text-[10.5px]">{inr(item.selling_price)}</td>
                <td className="px-2 py-2.5 text-right text-[11px] font-semibold">{inr(item.selling_price * item.qty - item.discount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-col items-end gap-1 text-[11px]">
          <div className="w-full max-w-[280px] space-y-1.5">
            <Row label="Subtotal" value={inr(sale.subtotal)} />
            {sale.discount > 0 && <Row label="Discount" value={`− ${inr(sale.discount)}`} />}
            <Row label="Taxable value" value={inr(taxable)} />
            <Row label={`GST @ ${num(sale.gst_pct, 1)}%`} value={inr(sale.gst_amount)} />
            <div className="flex justify-between border-t border-ink pt-2 text-[14px] font-bold">
              <span>Invoice total</span><span>{inr(sale.total)}</span>
            </div>
            <Row label="Amount received" value={inr(sale.paid_amount)} />
            <Row label="Balance due" value={inr(balance)} />
          </div>
        </div>

        {sale.notes && <p className="mt-5 rounded-lg bg-sand px-3 py-2 text-[10.5px] text-muted">{sale.notes}</p>}

        <div className="mt-6 border-t border-line pt-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Terms &amp; notes</p>
          <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{settings.invoiceTerms}</p>
          <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{settings.invoiceNotes}</p>
        </div>

        <div className="mt-8 flex items-end justify-between">
          <p className="text-[9px] text-muted">This is a computer-generated invoice. Hallmarking details are as per BIS standards.</p>
          <div className="text-right">
            <div className="mb-1 h-10 w-32 border-b border-line" />
            <p className="text-[9px] uppercase tracking-[0.14em] text-muted">Authorised signatory</p>
            <p className="text-[10px] font-semibold">{settings.businessName}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
