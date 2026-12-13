"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Copy,
  Download,
  History,
  Image as ImageIcon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Boxes,
  Filter,
  RotateCcw,
} from "lucide-react";
import { api, downloadFile, toast, useApi, confirmAction } from "@/lib/client";
import { CATEGORIES, JEWELLERY_TYPES, PURITIES, cls, ct, formatDate, gm, inr, num, today } from "@/lib/format";
import type { GoldRates } from "@/lib/calc";
import type { Product, Settings } from "@/lib/types";
import {
  Badge,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  ImageUploader,
  Modal,
  PageHeader,
  SearchBox,
  SectionHead,
  Segmented,
  Spinner,
  Stat,
  Thumb,
} from "@/components/ui";

type ProductsResponse = {
  products: Product[];
  stats: { count: number; totalQty: number; goldWeight: number; diamondWeight: number; stockValue: number; costValue: number };
  latestRates: GoldRates;
};

type FormState = {
  id: number | null;
  sku: string;
  name: string;
  category: string;
  type: string;
  purity: string;
  images: string[];
  gross_weight: string;
  net_gold_weight: string;
  stone_weight: string;
  diamond_weight: string;
  making_charges: string;
  making_type: "fixed" | "per_gram";
  wastage_pct: string;
  diamond_rate: string;
  stone_cost: string;
  purchase_price: string;
  mrp: string;
  selling_price: string;
  stock_qty: string;
  status: string;
  date_added: string;
  notes: string;
};

const emptyForm = (): FormState => ({
  id: null,
  sku: "",
  name: "",
  category: "Rings",
  type: "Modern",
  purity: "925 Silver",
  images: [],
  gross_weight: "",
  net_gold_weight: "",
  stone_weight: "",
  diamond_weight: "",
  making_charges: "",
  making_type: "fixed",
  wastage_pct: "4",
  diamond_rate: "",
  stone_cost: "",
  purchase_price: "",
  mrp: "",
  selling_price: "",
  stock_qty: "1",
  status: "Available",
  date_added: today(),
  notes: "",
});

export default function InventoryPage() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [purity, setPurity] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("date_desc");
  const [minWeight, setMinWeight] = useState("");
  const [maxWeight, setMaxWeight] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (purity) p.set("purity", purity);
    if (status) p.set("status", status);
    if (sort) p.set("sort", sort);
    if (minWeight) p.set("minWeight", minWeight);
    if (maxWeight) p.set("maxWeight", maxWeight);
    return p.toString();
  }, [q, category, purity, status, sort, minWeight, maxWeight]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQ(initial);
  }, []);

  const { data, loading, error, reload } = useApi<ProductsResponse>(`/api/products?${query}`);
  const { data: settingsData } = useApi<{ settings: Settings }>("/api/settings");
  const gstPct = Number(settingsData?.settings?.gstPct ?? 3);

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [actionRow, setActionRow] = useState<number | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const purchase = Number(form.purchase_price) || 0;
  const mrpValue = Number(form.mrp) || 0;
  const sellingValue = Number(form.selling_price) || 0;
  const profit = sellingValue - purchase;
  const margin = purchase > 0 ? (profit / purchase) * 100 : 0;
  const discountPct = mrpValue > 0 ? ((mrpValue - sellingValue) / mrpValue) * 100 : 0;

  function openNew() {
    setForm(emptyForm());
    setFormError(null);
    setEditorOpen(true);
    void loadSku("Rings", "925 Silver");
  }

  function openEdit(p: Product) {
    setForm({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      type: p.type,
      purity: p.purity,
      images: p.images,
      gross_weight: String(p.gross_weight),
      net_gold_weight: String(p.net_gold_weight),
      stone_weight: String(p.stone_weight),
      diamond_weight: String(p.diamond_weight),
      making_charges: String(p.making_charges),
      making_type: p.making_type,
      wastage_pct: String(p.wastage_pct),
      diamond_rate: String(p.diamond_rate),
      stone_cost: String(p.stone_cost),
      purchase_price: String(p.purchase_price),
      mrp: String(p.mrp ?? 0),
      selling_price: String(p.selling_price ?? 0),
      stock_qty: String(p.stock_qty),
      status: p.status,
      date_added: p.date_added,
      notes: p.notes,
    });
    setFormError(null);
    setEditorOpen(true);
  }

  async function loadSku(cat: string, pur: string) {
    try {
      const res = await api<{ sku: string }>(`/api/products/next-sku?category=${encodeURIComponent(cat)}&purity=${encodeURIComponent(pur)}`);
      setForm((f) => (f.id === null ? { ...f, sku: res.sku } : f));
    } catch {
      /* non-blocking */
    }
  }

  async function submit() {
    if (!form.name.trim()) return setFormError("Product name is required.");
    if (!(Number(form.mrp) > 0)) return setFormError("Enter the MRP for this piece.");
    if (!(Number(form.selling_price) > 0)) return setFormError("Enter the selling price for this piece.");
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        ...form,
        gross_weight: Number(form.gross_weight) || Number(form.net_gold_weight) || 0,
        net_gold_weight: Number(form.net_gold_weight) || 0,
        stone_weight: Number(form.stone_weight) || 0,
        diamond_weight: Number(form.diamond_weight) || 0,
        making_charges: Number(form.making_charges) || 0,
        wastage_pct: Number(form.wastage_pct) || 0,
        diamond_rate: Number(form.diamond_rate) || 0,
        stone_cost: Number(form.stone_cost) || 0,
        purchase_price: Number(form.purchase_price) || 0,
        mrp: Number(form.mrp) || 0,
        selling_price: Number(form.selling_price) || 0,
        stock_qty: Number(form.stock_qty) || 0,
      };
      if (form.id) {
        await api(`/api/products/${form.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast(`${form.sku} updated successfully.`);
      } else {
        await api(`/api/products`, { method: "POST", body: JSON.stringify(payload) });
        toast(`${form.sku} added to inventory.`);
      }
      setEditorOpen(false);
      await reload();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save the product.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Product) {
    if (!(await confirmAction(`Delete ${p.name} (${p.sku})? This cannot be undone.`))) return;
    try {
      await api(`/api/products/${p.id}`, { method: "DELETE" });
      toast("Product deleted.", "info");
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  async function duplicate(p: Product) {
    try {
      await api(`/api/products/${p.id}/duplicate`, { method: "POST" });
      toast(`${p.name} duplicated with a new item code.`);
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Duplicate failed", "error");
    }
  }

  async function exportExcel() {
    try {
      const all = await api<ProductsResponse>("/api/products?sort=date_desc");
      const rows = all.products.map((p) => ({
        "Item Code": p.sku,
        "Product Name": p.name,
        Category: p.category,
        "Jewellery Type": p.type,
        Purity: p.purity,
        "Gross Weight (g)": p.gross_weight,
        "Net Metal Weight (g)": p.net_gold_weight,
        "Stone Weight (g)": p.stone_weight,
        "Diamond Weight (ct)": p.diamond_weight,
        "Making Charges": p.making_charges,
        "Wastage %": p.wastage_pct,
        "Purchase Price": p.purchase_price,
        MRP: p.mrp,
        "Selling Price": p.selling_price,
        "Stock Qty": p.stock_qty,
        Status: p.status,
        "Date Added": p.date_added,
        Notes: p.notes,
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory");
      const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      downloadFile(`trishul-jewels-inventory-${today()}.xlsx`, out, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      toast(`${rows.length} products exported to Excel.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    }
  }

  async function importExcel(file: File | null) {
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      if (!rows.length) return toast("The selected sheet has no rows.", "error");
      const res = await api<{ created: number; updated: number; skipped: number }>("/api/products/bulk", {
        method: "POST",
        body: JSON.stringify({ rows }),
      });
      toast(`Import complete — ${res.created} created, ${res.updated} updated, ${res.skipped} skipped.`);
      await reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Import failed", "error");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  }

  const activeFilters = [category, purity, status, minWeight, maxWeight].filter(Boolean).length;

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Stock Control"
        title="Jewellery inventory"
        description="925 silver, 999 silver and imitation pieces with weight, making charges, historical purchase cost and live market valuation."
        actions={
          <>
            <input ref={importRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => importExcel(e.target.files?.[0] ?? null)} />
            <button className="btn-ghost" onClick={() => importRef.current?.click()}>
              <Upload className="h-4 w-4" /> <span className="hidden sm:inline">Import</span>
            </button>
            <button className="btn-ghost" onClick={exportExcel}>
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export</span>
            </button>
            <button className="btn-primary" onClick={openNew}>
              <Plus className="h-4 w-4" /> Add product
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Stock value (market)" value={inr(data?.stats.stockValue ?? 0, { compact: true })} sub={`${inr(data?.stats.costValue ?? 0, { compact: true })} at cost`} icon={<Boxes className="h-4 w-4" />} />
        <Stat label="Stock items" value={num(data?.stats.totalQty ?? 0, 0)} sub={`${data?.stats.count ?? 0} unique designs`} icon={<ImageIcon className="h-4 w-4" />} />
        <Stat label="Metal weight" value={gm(data?.stats.goldWeight ?? 0)} sub="net silver in stock" icon={<Boxes className="h-4 w-4" />} />
        <Stat label="Diamond weight" value={ct(data?.stats.diamondWeight ?? 0)} sub="total carats held" icon={<Boxes className="h-4 w-4" />} />
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search item code or product name…" className="w-full sm:w-64" />
          <select className="input w-auto py-2 text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select className="input w-auto py-2 text-xs" value={purity} onChange={(e) => setPurity(e.target.value)}>
            <option value="">All purities</option>
            {PURITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select className="input w-auto py-2 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="Available">Available</option>
            <option value="Reserved">Reserved</option>
            <option value="Sold">Sold</option>
          </select>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={cls("btn-ghost btn-sm", activeFilters > 0 && "border-gold text-gold-deep")}
          >
            <Filter className="h-3.5 w-3.5" /> More{activeFilters > 0 ? ` (${activeFilters})` : ""}
          </button>
          <select className="input ml-auto w-auto py-2 text-xs" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="price_desc">Price: high to low</option>
            <option value="price_asc">Price: low to high</option>
            <option value="name_asc">Name A–Z</option>
            <option value="weight_desc">Heaviest first</option>
            <option value="category">Category</option>
          </select>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-sand/50 px-3.5 py-3">
            <Field label="Min net metal (g)" className="w-32">
              <input type="number" min="0" step="0.1" className="input py-2" value={minWeight} onChange={(e) => setMinWeight(e.target.value)} placeholder="0" />
            </Field>
            <Field label="Max net metal (g)" className="w-32">
              <input type="number" min="0" step="0.1" className="input py-2" value={maxWeight} onChange={(e) => setMaxWeight(e.target.value)} placeholder="Any" />
            </Field>
            <button
              className="btn-ghost btn-sm"
              onClick={() => {
                setCategory("");
                setPurity("");
                setStatus("");
                setMinWeight("");
                setMaxWeight("");
                setQ("");
              }}
            >
              <RotateCcw className="h-3 w-3" /> Reset filters
            </button>
            <p className="ml-auto text-[11px] text-muted">
              {loading ? "Updating…" : `${data?.stats.count ?? 0} products · ${data?.stats.totalQty ?? 0} pieces`}
            </p>
          </div>
        )}

        {error && <div className="p-4"><ErrorNote message={error} /></div>}

        {loading && !data ? (
          <Spinner label="Loading inventory…" />
        ) : !data?.products.length ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No jewellery found"
            description="Adjust your filters or add a new piece to the inventory."
            action={<button className="btn-primary btn-sm" onClick={openNew}><Plus className="h-3.5 w-3.5" /> Add product</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px]">
              <thead className="border-b border-line bg-sand/40">
                <tr>
                  <th className="th">Jewellery piece</th>
                  <th className="th">Category</th>
                  <th className="th">Purity</th>
                  <th className="th text-right">Gross / Net</th>
                  <th className="th text-right">Diamond</th>
                  <th className="th text-right">Making + Wastage</th>
                  <th className="th text-right">Purchase</th>
                  <th className="th text-right">Selling price</th>
                  <th className="th text-center">Qty</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.products.map((p) => (
                  <tr key={p.id} className="group transition hover:bg-sand/40">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Thumb src={p.images[0]} alt={p.name} className="h-11 w-11 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{p.name}</p>
                          <p className="text-[10.5px] text-muted">{p.sku} · {formatDate(p.date_added)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td">
                      <p className="text-[12px]">{p.category}</p>
                      <p className="text-[10px] text-muted">{p.type}</p>
                    </td>
                    <td className="td"><Badge tone="gold">{p.purity}</Badge></td>
                    <td className="td text-right">
                      <p>{gm(p.gross_weight)}</p>
                      <p className="text-[10px] text-muted">
                        {p.net_gold_weight > 0 ? `${gm(p.net_gold_weight)} net` : "priced per piece"}
                      </p>
                    </td>
                    <td className="td text-right">
                      {p.diamond_weight > 0 ? ct(p.diamond_weight) : <span className="text-muted">—</span>}
                    </td>
                    <td className="td text-right">
                      <p>{inr(p.making_charges)}</p>
                      <p className="text-[10px] text-muted">{num(p.wastage_pct, 1)}% wastage</p>
                    </td>
                    <td className="td text-right text-muted">{inr(p.purchase_price)}</td>
                    <td className="td text-right">
                      <p className="font-bold">{inr(p.selling_price ?? 0)}</p>
                      <p className="text-[10px] text-muted line-through">MRP {inr(p.mrp ?? 0)}</p>
                    </td>
                    <td className="td text-center font-semibold">{p.stock_qty}</td>
                    <td className="td">
                      <Badge tone={p.status === "Available" ? "green" : p.status === "Reserved" ? "gold" : "neutral"} dot>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="td">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setHistoryProduct(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-sand hover:text-ink" title="Stock history">
                          <History className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-sand hover:text-ink" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <div className="relative">
                          <button
                            onClick={() => setActionRow(actionRow === p.id ? null : p.id)}
                            className="rounded-lg p-1.5 text-muted transition hover:bg-sand hover:text-ink"
                            title="More actions"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                          {actionRow === p.id && (
                            <div className="absolute right-0 top-8 z-20 w-40 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lift">
                              <button
                                onClick={() => { setActionRow(null); void duplicate(p); }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-sand"
                              >
                                <Copy className="h-3.5 w-3.5" /> Duplicate
                              </button>
                              <button
                                onClick={() => { setActionRow(null); void remove(p); }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-wine hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* editor */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        size="lg"
        title={form.id ? "Edit jewellery piece" : "Add jewellery to inventory"}
        description="Purchase cost is stored permanently; selling price is recalculated at today's metal rates."
        footer={
          <>
            <button className="btn-ghost" onClick={() => setEditorOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={submit} disabled={saving}>
              {saving ? "Saving…" : form.id ? "Save changes" : "Add to inventory"}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {formError && <ErrorNote message={formError} />}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Item code / SKU" className="sm:col-span-2" hint="Auto-generated, editable">
              <div className="flex gap-1.5">
                <input className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                <button
                  type="button"
                  className="btn-ghost px-2.5"
                  title="Regenerate item code"
                  onClick={() => loadSku(form.category, form.purity)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </Field>
            <Field label="Product name" required className="sm:col-span-2">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Celeste Solitaire Halo Ring" />
            </Field>
            <Field label="Category">
              <select
                className="input"
                value={form.category}
                onChange={(e) => {
                  setForm({ ...form, category: e.target.value });
                  if (!form.id) loadSku(e.target.value, form.purity);
                }}
              >
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Jewellery type">
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {JEWELLERY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Metal / purity">
              <select
                className="input"
                value={form.purity}
                onChange={(e) => {
                  setForm({ ...form, purity: e.target.value });
                  if (!form.id) loadSku(form.category, e.target.value);
                }}
              >
                {PURITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Stock quantity">
              <input type="number" min="0" className="input" value={form.stock_qty} onChange={(e) => setForm({ ...form, stock_qty: e.target.value })} />
            </Field>
          </div>

          <div>
            <SectionHead title="Product images" subtitle="Upload multiple photographs — the first becomes the catalog cover" />
            <div className="mt-2.5">
              <ImageUploader images={form.images} onChange={(images) => setForm({ ...form, images })} />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-sand/40 p-3.5">
            <p className="label mb-2.5">Stock, cost &amp; status</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="MRP (₹)" hint="Printed maximum retail price">
                <input
                  type="number"
                  step="10"
                  min="0"
                  className="input"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value, selling_price: form.selling_price || e.target.value })}
                />
              </Field>
              <Field label="Selling price (₹)" hint="What you actually charge">
                <input type="number" step="10" min="0" className="input" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} />
              </Field>
              <Field label="Purchase price (₹)" hint="Saved permanently as historical cost">
                <input type="number" step="100" min="0" className="input" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} />
              </Field>
              <Field label="Date added">
                <input type="date" className="input" value={form.date_added} onChange={(e) => setForm({ ...form, date_added: e.target.value })} />
              </Field>
              <Field label="Status">
                <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option>Available</option>
                  <option>Reserved</option>
                  <option>Sold</option>
                </select>
              </Field>
              <Field label="Notes" className="sm:col-span-2 lg:col-span-2">
                <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Certification, design notes…" />
              </Field>
            </div>
          </div>

          <div className="rounded-xl border border-gold/30 bg-gold-light/25 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-deep">Price summary</p>
              <Badge tone="gold">
                {discountPct > 0 ? `${discountPct.toFixed(0)}% off MRP` : "MRP = selling price"}
              </Badge>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-3">
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">MRP</dt>
                <dd className="font-medium line-through">{inr(mrpValue)}</dd>
              </div>
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">Selling price</dt>
                <dd className="font-semibold">{inr(sellingValue)}</dd>
              </div>
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">Purchase cost</dt>
                <dd className="font-medium">{inr(purchase)}</dd>
              </div>
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">Profit per piece</dt>
                <dd className={cls("font-semibold", profit >= 0 ? "text-emeraldx" : "text-wine")}>{inr(profit)}</dd>
              </div>
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">Margin on cost</dt>
                <dd className={cls("font-medium", margin >= 0 ? "text-emeraldx" : "text-wine")}>{margin.toFixed(1)}%</dd>
              </div>
              <div className="flex justify-between border-b border-gold/15 pb-1">
                <dt className="text-muted">You save vs MRP</dt>
                <dd className="font-medium">{discountPct.toFixed(1)}%</dd>
              </div>
            </dl>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              Prices are exactly what you type here — no metal-rate or weight calculations.
            </p>
          </div>
        </div>
      </Modal>

      <StockHistoryModal product={historyProduct} onClose={() => setHistoryProduct(null)} />
    </div>
  );
}

function StockHistoryModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { data, loading } = useApi<{
    product: Product;
    movements: { id: number; type: string; qty: number; reason: string; ref: string; date: string }[];
    sales: { invoice_no: string; date: string; customer_name: string; qty: number; selling_price: number; profit: number }[];
  }>(product ? `/api/products/${product.id}` : null);

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product ? `Stock history · ${product.sku}` : "Stock history"}
      description={product?.name}
      size="md"
    >
      {loading || !data ? (
        <Spinner />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">On hand</p>
              <p className="mt-0.5 text-lg font-bold">{data.product.stock_qty}</p>
            </div>
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Purchase cost</p>
              <p className="mt-0.5 text-lg font-bold">{inr(data.product.purchase_price)}</p>
            </div>
            <div className="rounded-xl border border-line p-2.5">
              <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Market value</p>
              <p className="mt-0.5 text-lg font-bold">{inr(data.product.market_value ?? 0)}</p>
            </div>
          </div>

          <div>
            <p className="label">Movement history</p>
            <div className="overflow-hidden rounded-xl border border-line">
              <table className="w-full">
                <thead className="bg-sand/60">
                  <tr><th className="th py-2">Date</th><th className="th py-2">Type</th><th className="th py-2 text-right">Qty</th><th className="th py-2">Reason</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.movements.map((m) => (
                    <tr key={m.id}>
                      <td className="td py-2 text-[11px] text-muted">{formatDate(m.date)}</td>
                      <td className="td py-2"><Badge tone={m.qty >= 0 ? "green" : "gold"}>{m.type}</Badge></td>
                      <td className={cls("td py-2 text-right font-semibold", m.qty < 0 ? "text-wine" : "text-emeraldx")}>
                        {m.qty > 0 ? "+" : ""}{m.qty}
                      </td>
                      <td className="td py-2 text-[11px] text-muted">{m.reason}</td>
                    </tr>
                  ))}
                  {data.movements.length === 0 && <tr><td colSpan={4} className="td text-center text-muted">No movements recorded.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="label">Sales of this item</p>
            <div className="space-y-1.5">
              {data.sales.length === 0 && <p className="text-xs text-muted">This piece has not been sold yet.</p>}
              {data.sales.map((sale) => (
                <div key={sale.invoice_no} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[11.5px]">
                  <div>
                    <p className="font-semibold">{sale.invoice_no}</p>
                    <p className="text-[10px] text-muted">{sale.customer_name} · {formatDate(sale.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{inr(sale.selling_price)}</p>
                    <p className="text-[10px] text-emeraldx">profit {inr(sale.profit)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
