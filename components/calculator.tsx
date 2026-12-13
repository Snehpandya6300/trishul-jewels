"use client";

import { useState } from "react";
import Link from "next/link";
import { Calculator, Gem, RotateCcw, Save, Sparkles } from "lucide-react";
import { api, toast, useApi } from "@/lib/client";
import { CATEGORIES, PURITIES, cls, inr, pct, today } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Badge, Card, ErrorNote, Field, Modal, SectionHead } from "@/components/ui";

type Mode = "jewellery" | "ring";

type Form = {
  purity: string;
  name: string;
  sku: string;
  category: string;
  purchaseCost: string;
  mrp: string;
  sellingPrice: string;
  stockQty: string;
};

const defaults = (mode: Mode): Form => ({
  purity: "925 Silver",
  name: "",
  sku: "",
  category: mode === "ring" ? "Rings" : "Imitation Jewellery",
  purchaseCost: "",
  mrp: "",
  sellingPrice: "",
  stockQty: "1",
});

export function CalculatorWorkbench({ mode }: { mode: Mode }) {
  const isRing = mode === "ring";
  const [form, setForm] = useState<Form>(defaults(mode));
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetId, setTargetId] = useState("");

  const { data: productsData, reload: reloadProducts } = useApi<{ products: Product[] }>("/api/products?sort=date_desc");

  const cost = Number(form.purchaseCost) || 0;
  const mrp = Number(form.mrp) || 0;
  const selling = Number(form.sellingPrice) || 0;
  const profit = selling - cost;
  const margin = cost > 0 ? (profit / cost) * 100 : 0;
  const discountPct = mrp > 0 ? ((mrp - selling) / mrp) * 100 : 0;
  const savings = Math.max(0, mrp - selling);

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function loadProduct(id: string) {
    const product = productsData?.products.find((p) => p.id === Number(id));
    if (!product) return;
    setForm({
      purity: product.purity,
      name: product.name,
      sku: product.sku,
      category: product.category,
      purchaseCost: String(product.purchase_price),
      mrp: String(product.mrp ?? 0),
      sellingPrice: String(product.selling_price ?? 0),
      stockQty: "1",
    });
    toast(`Loaded ${product.sku} into the calculator.`, "info");
  }

  async function saveAsProduct() {
    if (!form.name.trim()) return setError("Give the piece a name before saving.");
    if (mrp <= 0) return setError("Enter the MRP.");
    if (selling <= 0) return setError("Enter the selling price.");
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ product: Product }>("/api/products", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          sku: form.sku,
          category: isRing ? "Rings" : form.category,
          type: isRing ? "Solitaire" : "Modern",
          purity: form.purity,
          images: [],
          mrp,
          selling_price: selling,
          purchase_price: cost,
          stock_qty: Number(form.stockQty) || 1,
          date_added: today(),
          notes: "Priced with the Trishul Jewels price worksheet.",
        }),
      });
      toast(`${res.product.sku} saved to inventory at ${inr(selling)}.`);
      setSaveOpen(false);
      setForm((f) => ({ ...f, name: "", sku: "" }));
      await reloadProducts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the piece.");
    } finally {
      setSaving(false);
    }
  }

  async function applyToExisting() {
    if (!targetId) return setError("Select an item to update.");
    if (mrp <= 0 || selling <= 0) return setError("Enter both the MRP and the selling price.");
    setSaving(true);
    setError(null);
    try {
      await api(`/api/products/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify({ mrp, selling_price: selling, purchase_price: cost || undefined }),
      });
      toast("Prices updated on the selected piece.");
      await reloadProducts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
      <Card className="p-4 md:p-5">
        <SectionHead
          title={isRing ? "Ring price" : "Piece price"}
          subtitle="Set the MRP and the selling price. That is the whole calculation."
          action={
            <button className="btn-ghost btn-sm" onClick={() => { setForm(defaults(mode)); setError(null); }}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          }
        />

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label={isRing ? "Ring name" : "Piece name"} className="sm:col-span-2">
            <input className="input" value={form.name} onChange={(e) => update("name", e.target.value)} placeholder={isRing ? "e.g. Luna Moonstone Ring" : "e.g. Polki Choker Set"} />
          </Field>
          <Field label="Item code" hint="Leave blank to auto-generate">
            <input className="input" value={form.sku} onChange={(e) => update("sku", e.target.value)} placeholder="Auto-generated" />
          </Field>
          <Field label={isRing ? "Metal / purity" : "Category"}>
            {isRing ? (
              <select className="input" value={form.purity} onChange={(e) => update("purity", e.target.value)}>
                {PURITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            ) : (
              <select className="input" value={form.category} onChange={(e) => update("category", e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
          </Field>
          {!isRing && (
            <Field label="Metal / purity">
              <select className="input" value={form.purity} onChange={(e) => update("purity", e.target.value)}>
                {PURITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
          )}
          {productsData?.products.length ? (
            <Field label="Load an existing piece" className="sm:col-span-2">
              <select className="input" value="" onChange={(e) => loadProduct(e.target.value)}>
                <option value="">Select a piece to prefill its MRP and selling price…</option>
                {productsData.products.map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} — {p.name} ({inr(p.selling_price)})</option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 rounded-xl border border-line bg-sand/40 p-3.5 sm:grid-cols-3">
          <Field label="MRP (₹)" hint="Printed on the tag">
            <input
              type="number"
              step="10"
              min="0"
              className="input"
              value={form.mrp}
              onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value, sellingPrice: f.sellingPrice || e.target.value }))}
            />
          </Field>
          <Field label="Selling price (₹)" hint="What you charge">
            <input type="number" step="10" min="0" className="input" value={form.sellingPrice} onChange={(e) => update("sellingPrice", e.target.value)} />
          </Field>
          <Field label="Purchase cost (₹)" hint="Optional — for margin only">
            <input type="number" step="10" min="0" className="input" value={form.purchaseCost} onChange={(e) => update("purchaseCost", e.target.value)} />
          </Field>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-line px-3.5 py-2.5 text-[12px]">
          <span className="text-muted">You save vs MRP</span>
          <span className="font-semibold">
            {inr(savings)} {mrp > 0 && <span className="text-muted">({discountPct.toFixed(1)}%)</span>}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => { setError(null); setSaveOpen(true); }}>
            <Save className="h-4 w-4" /> Save as new item
          </button>
          <button className="btn-ghost" onClick={applyToExisting} disabled={!targetId || saving}>
            Apply to existing item
          </button>
        </div>
        <select className="input mt-2 py-2 text-xs" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
          <option value="">Or select an item to update its prices…</option>
          {(isRing ? productsData?.products.filter((p) => p.category === "Rings") : productsData?.products ?? [])?.map((p) => (
            <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
          ))}
        </select>
        {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      </Card>

      <div className="space-y-3.5">
        <Card className="overflow-hidden border-ink bg-ink p-5 text-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">Selling price</p>
              <p className="mt-1.5 font-display text-[38px] leading-none text-gold-soft">{inr(selling)}</p>
              <p className="mt-2 text-[11px] text-white/45">
                MRP <span className="line-through">{inr(mrp)}</span>
                {discountPct > 0 ? ` · ${discountPct.toFixed(0)}% off` : ""}
              </p>
            </div>
            <span className="rounded-lg border border-white/15 bg-white/5 p-2 text-gold-soft"><Gem className="h-4 w-4" /></span>
          </div>

          <dl className="mt-5 space-y-1.5 text-[12px]">
            {[
              ["MRP", mrp],
              ["Selling price", selling],
              ["Purchase cost", cost],
              ["Profit per piece", profit],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <dt className="text-white/50">{label}</dt>
                <dd className={cls(Number(value) < 0 ? "text-red-300" : "text-white/90")}>{inr(Number(value))}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
            <span className="text-[10px] uppercase tracking-[0.14em] text-white/45">Margin on cost</span>
            <span className={cls("text-sm font-bold", margin >= 0 ? "text-emerald-300" : "text-red-300")}>{pct(margin)}</span>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">How this works</p>
          <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
            <li>MRP is the printed tag price.</li>
            <li>Selling price is what the customer pays.</li>
            <li>Profit per piece = selling price − purchase cost.</li>
            <li>No metal rate, weight or making-charge maths is applied.</li>
          </ul>
          <Link href="/inventory" className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-gold-deep hover:underline">
            <Sparkles className="h-3 w-3" /> Manage prices in inventory
          </Link>
        </Card>
      </div>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save to inventory"
        description="The piece is added with this MRP and selling price."
        footer={
          <>
            <button className="btn-ghost" onClick={() => setSaveOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={saveAsProduct} disabled={saving}>{saving ? "Saving…" : "Save piece"}</button>
          </>
        }
      >
        <div className="space-y-3">
          {error && <ErrorNote message={error} />}
          <Field label="Product name" required>
            <input className="input" value={form.name} onChange={(e) => update("name", e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Item code" hint="Blank = auto-generate">
              <input className="input" value={form.sku} onChange={(e) => update("sku", e.target.value)} placeholder="AUTO" />
            </Field>
            <Field label="Quantity">
              <input type="number" min="1" className="input" value={form.stockQty} onChange={(e) => update("stockQty", e.target.value)} />
            </Field>
          </div>
          <div className="rounded-xl bg-sand px-3 py-2.5 text-[11px] text-muted">
            <div className="flex justify-between"><span>MRP</span><span className="font-semibold text-ink">{inr(mrp)}</span></div>
            <div className="mt-1 flex justify-between"><span>Selling price</span><span className="font-semibold text-ink">{inr(selling)}</span></div>
            <div className="mt-1 flex justify-between"><span>Purchase cost</span><span className="font-semibold text-ink">{inr(cost)}</span></div>
          </div>
          {!form.name && <ErrorNote message="A product name is required." />}
        </div>
      </Modal>

      <span className="hidden"><Calculator className="h-4 w-4" /></span>
      <span className="hidden"><Badge>{form.purity}</Badge></span>
    </div>
  );
}
