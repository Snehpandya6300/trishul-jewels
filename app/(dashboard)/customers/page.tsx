"use client";

import { useEffect, useState } from "react";
import { Eye, Pencil, Plus, Trash2, Users, Wallet, Sparkles, TrendingUp } from "lucide-react";
import { api, confirmAction, toast, useApi } from "@/lib/client";
import { cls, formatDate, inr, num } from "@/lib/format";
import type { Customer } from "@/lib/types";
import {
  Badge,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Modal,
  PageHeader,
  SearchBox,
  Spinner,
  Stat,
  Thumb,
} from "@/components/ui";

type CustomersResponse = {
  customers: Customer[];
  summary: { total: number; totalPurchase: number; outstanding: number; repeat: number };
};

type DetailResponse = {
  customer: Customer;
  sales: { id: number; invoice_no: string; date: string; total: number; paid_amount: number; payment_status: string; profit: number; item_count: number }[];
  items: { id: number; name: string; sku: string; category: string; image: string; qty: number; selling_price: number; invoice_no: string; date: string }[];
};

const emptyForm = { id: null as number | null, name: "", phone: "", email: "", address: "", notes: "" };

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 220);
    return () => clearTimeout(t);
  }, [q]);
  const { data, loading, reload } = useApi<CustomersResponse>(`/api/customers?q=${encodeURIComponent(debounced)}`);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Customer | null>(null);

  async function save() {
    if (!form.name.trim()) return setError("Customer name is required.");
    setSaving(true);
    setError(null);
    try {
      if (form.id) {
        await api(`/api/customers/${form.id}`, { method: "PATCH", body: JSON.stringify(form) });
        toast("Customer details updated.");
      } else {
        await api("/api/customers", { method: "POST", body: JSON.stringify(form) });
        toast("Customer added.");
      }
      setOpen(false);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the customer.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(customer: Customer) {
    if (!(await confirmAction(`Delete ${customer.name}?`))) return;
    try {
      await api(`/api/customers/${customer.id}`, { method: "DELETE" });
      toast("Customer deleted.", "info");
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  const summary = data?.summary;

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Client Book"
        title="Customers"
        description="Purchase history, lifetime value and outstanding balances for every client relationship."
        actions={
          <button
            className="btn-primary"
            onClick={() => { setForm(emptyForm); setError(null); setOpen(true); }}
          >
            <Plus className="h-4 w-4" /> Add customer
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Total customers" value={num(summary?.total ?? 0, 0)} sub="in your client book" icon={<Users className="h-4 w-4" />} accent />
        <Stat label="Lifetime purchases" value={inr(summary?.totalPurchase ?? 0, { compact: true })} sub="across all invoices" icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="Outstanding balance" value={inr(summary?.outstanding ?? 0, { compact: true })} sub="pending collections" icon={<Wallet className="h-4 w-4" />} />
        <Stat label="Repeat clients" value={num(summary?.repeat ?? 0, 0)} sub="purchased more than once" icon={<Sparkles className="h-4 w-4" />} />
      </div>

      <Card className="mt-3.5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, phone, email or ID…" className="w-full sm:w-80" />
          <p className="text-[11px] text-muted">{loading ? "Searching…" : `${data?.customers.length ?? 0} customers`}</p>
        </div>
        {loading && !data ? (
          <Spinner label="Loading customers…" />
        ) : !data?.customers.length ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="No customers found" description="Add your first client to start tracking their purchases." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-line bg-sand/40">
                <tr>
                  <th className="th">Customer</th>
                  <th className="th">Contact</th>
                  <th className="th">Location</th>
                  <th className="th text-center">Invoices</th>
                  <th className="th text-right">Total purchase</th>
                  <th className="th text-right">Outstanding</th>
                  <th className="th">Since</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.customers.map((c) => (
                  <tr key={c.id} className="transition hover:bg-sand/40">
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-light text-[11px] font-bold text-gold-deep">
                          {c.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                        </span>
                        <div>
                          <p className="font-semibold">{c.name}</p>
                          <p className="text-[10px] text-muted">{c.code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td">
                      <p className="text-[12px]">{c.phone || "—"}</p>
                      <p className="text-[10px] text-muted">{c.email || "—"}</p>
                    </td>
                    <td className="td max-w-[160px] truncate text-[12px] text-muted">{c.address || "—"}</td>
                    <td className="td text-center">{Number(c.purchase_count ?? 0)}</td>
                    <td className="td text-right font-semibold">{inr(Number(c.total_purchase ?? 0))}</td>
                    <td className={cls("td text-right font-semibold", Number(c.outstanding ?? 0) > 0 ? "text-wine" : "text-muted")}>
                      {inr(Number(c.outstanding ?? 0))}
                    </td>
                    <td className="td whitespace-nowrap text-[11px] text-muted">{formatDate(c.created_at)}</td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setDetail(c)} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="View history">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setForm({ id: c.id, name: c.name, phone: c.phone, email: c.email, address: c.address, notes: c.notes });
                            setError(null);
                            setOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => remove(c)} className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-wine" title="Delete">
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

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Edit customer" : "Add customer"}
        description="Contact details power invoices, reminders and purchase history."
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : form.id ? "Save changes" : "Add customer"}</button>
          </>
        }
      >
        <div className="space-y-3">
          {error && <ErrorNote message={error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" required>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Phone number">
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 …" />
            </Field>
            <Field label="Email">
              <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Address">
              <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Preferences, anniversary dates, styling notes…" />
            </Field>
          </div>
        </div>
      </Modal>

      <CustomerDetail customer={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

function CustomerDetail({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const { data, loading } = useApi<DetailResponse>(customer ? `/api/customers/${customer.id}` : null);
  return (
    <Modal
      open={Boolean(customer)}
      onClose={onClose}
      size="lg"
      title={customer?.name ?? "Customer"}
      description={customer ? `${customer.code} · ${customer.phone || "No phone"} · ${customer.email || "No email"}` : ""}
    >
      {loading || !data ? (
        <Spinner />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Invoices</p>
              <p className="mt-0.5 text-lg font-bold">{data.sales.length}</p>
            </div>
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Total purchase</p>
              <p className="mt-0.5 text-lg font-bold">{inr(data.sales.reduce((s, x) => s + x.total, 0), { compact: true })}</p>
            </div>
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Outstanding</p>
              <p className="mt-0.5 text-lg font-bold text-wine">{inr(data.sales.reduce((s, x) => s + (x.total - x.paid_amount), 0), { compact: true })}</p>
            </div>
          </div>

          <div>
            <p className="label">Purchase history</p>
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full">
                <thead className="bg-sand/60">
                  <tr>
                    <th className="th py-2">Invoice</th>
                    <th className="th py-2">Date</th>
                    <th className="th py-2 text-center">Items</th>
                    <th className="th py-2 text-right">Amount</th>
                    <th className="th py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.sales.map((s) => (
                    <tr key={s.id}>
                      <td className="td py-2"><a href={`/sales/${s.id}/invoice`} className="font-medium hover:text-gold-deep">{s.invoice_no}</a></td>
                      <td className="td py-2 text-[11px] text-muted">{formatDate(s.date)}</td>
                      <td className="td py-2 text-center">{s.item_count}</td>
                      <td className="td py-2 text-right font-semibold">{inr(s.total)}</td>
                      <td className="td py-2 text-right">
                        <Badge tone={s.payment_status === "Paid" ? "green" : s.payment_status === "Partial" ? "gold" : "red"} dot>
                          {s.payment_status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {!data.sales.length && <tr><td colSpan={5} className="td text-center text-muted">No purchases yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="label">Pieces purchased</p>
            <div className="space-y-1.5">
              {data.items.slice(0, 6).map((item) => (
                <div key={item.id} className="flex items-center gap-2.5 rounded-lg border border-line px-2.5 py-2">
                  <Thumb src={item.image} alt={item.name} className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold">{item.name}</p>
                    <p className="text-[10px] text-muted">{item.sku} · {formatDate(item.date)}</p>
                  </div>
                  <span className="text-[11px] font-semibold">{inr(item.selling_price * item.qty)}</span>
                </div>
              ))}
              {!data.items.length && <p className="text-xs text-muted">No individual pieces recorded.</p>}
            </div>
          </div>

          {data.customer.notes && (
            <div className="rounded-lg bg-sand px-3 py-2.5 text-[11px] leading-relaxed text-muted">{data.customer.notes}</div>
          )}
        </div>
      )}
    </Modal>
  );
}
