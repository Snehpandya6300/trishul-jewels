"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Download,
  FileSpreadsheet,
  Save,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  Landmark,
  Percent,
  ReceiptText,
  Users,
  UserPlus,
  DatabaseBackup,
} from "lucide-react";
import * as XLSX from "xlsx";
import { api, confirmAction, downloadFile, toast, useApi } from "@/lib/client";
import { cls, inr, today } from "@/lib/format";
import type { Settings, TeamMember } from "@/lib/types";
import { Badge, Card, ErrorNote, Field, PageHeader, SectionHead, Skeleton } from "@/components/ui";

export default function SettingsPage() {
  const { data, loading, reload } = useApi<{ settings: Settings }>("/api/settings");
  const [form, setForm] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data?.settings && !dirty) setForm(data.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  function patch<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
    setDirty(true);
  }

  const team: TeamMember[] = form?.team ?? [];

  function patchMember(index: number, key: keyof TeamMember, value: string) {
    setForm((f) =>
      f
        ? { ...f, team: (f.team ?? []).map((member, i) => (i === index ? { ...member, [key]: value } : member)) }
        : f
    );
    setDirty(true);
  }

  function addMember() {
    setForm((f) =>
      f ? { ...f, team: [...(f.team ?? []), { name: "", email: "", role: "Manager" }] } : f
    );
    setDirty(true);
  }

  function removeMember(index: number) {
    setForm((f) => (f ? { ...f, team: (f.team ?? []).filter((_, i) => i !== index) } : f));
    setDirty(true);
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify(form) });
      toast("Business settings saved.");
      setDirty(false);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function exportBackup() {
    try {
      const [products, sales, customers, investments, rates, expenses] = await Promise.all([
        api<unknown>("/api/products?sort=date_desc"),
        api<unknown>("/api/sales"),
        api<unknown>("/api/customers"),
        api<unknown>("/api/investments"),
        api<unknown>("/api/gold-rates?limit=365"),
        api<unknown>("/api/expenses"),
      ]);
      const backup = {
        exportedAt: new Date().toISOString(),
        business: form,
        products,
        sales,
        customers,
        investments,
        goldRates: rates,
        expenses,
      };
      downloadFile(`trishul-jewels-backup-${today()}.json`, JSON.stringify(backup, null, 2), "application/json");
      toast("Full data backup downloaded.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Backup failed", "error");
    }
  }

  async function exportInventory() {
    try {
      const res = await api<{ products: { sku: string; name: string; category: string; purity: string; net_gold_weight: number; diamond_weight: number; stock_qty: number; purchase_price: number; mrp: number; selling_price: number; status: string }[] }>("/api/products");
      const ws = XLSX.utils.json_to_sheet(
        res.products.map((p) => ({
          "Item Code": p.sku,
          Product: p.name,
          Category: p.category,
          Purity: p.purity,
          "Net Gold (g)": p.net_gold_weight,
          "Diamond (ct)": p.diamond_weight,
          Qty: p.stock_qty,
          "Purchase Price": p.purchase_price,
          MRP: p.mrp,
          "Selling Price": p.selling_price,
          Status: p.status,
        }))
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory");
      downloadFile(`trishul-jewels-inventory-${today()}.xlsx`, XLSX.write(wb, { bookType: "xlsx", type: "array" }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      toast("Inventory workbook exported.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export failed", "error");
    }
  }

  async function resetDemo() {
    if (!(await confirmAction("Delete every product, sale, customer, investment and expense, and clear your business profile? This cannot be undone and your dashboard will start blank."))) return;
    try {
      await api("/api/admin/reset", { method: "POST" });
      toast("All records cleared — the dashboard starts blank.");
      window.location.reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Reset failed", "error");
    }
  }

  if (loading || !form) {
    return (
      <div>
        <PageHeader eyebrow="Configuration" title="Settings" />
        <div className="space-y-3.5">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeUp pb-16">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Business identity, pricing defaults, taxation, invoicing, roles and data ownership."
        actions={
          <button className="btn-primary" onClick={save} disabled={saving || !dirty}>
            <Save className="h-4 w-4" /> {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
        }
      />

      {error && <div className="mb-3"><ErrorNote message={error} /></div>}

      <div className="grid gap-3.5 xl:grid-cols-3">
        <div className="space-y-3.5 xl:col-span-2">
          <Card className="p-4 md:p-5">
            <SectionHead title="Business profile" subtitle="Appears on invoices, catalogs and shared product sheets" action={<Building2 className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Business name" required>
                <input className="input" value={form.businessName} onChange={(e) => patch("businessName", e.target.value)} />
              </Field>
              <Field label="Tagline">
                <input className="input" value={form.tagline} onChange={(e) => patch("tagline", e.target.value)} />
              </Field>
              <Field label="Owner / proprietor">
                <input className="input" value={form.ownerName} onChange={(e) => patch("ownerName", e.target.value)} />
              </Field>
              <Field label="Logo monogram" hint="Two letters used in the brand mark">
                <input className="input" maxLength={3} value={form.logoText} onChange={(e) => patch("logoText", e.target.value)} />
              </Field>
              <Field label="Phone">
                <input className="input" value={form.phone} onChange={(e) => patch("phone", e.target.value)} />
              </Field>
              <Field label="Email">
                <input className="input" type="email" value={form.email} onChange={(e) => patch("email", e.target.value)} />
              </Field>
              <Field label="Registered address" className="sm:col-span-2">
                <textarea className="input min-h-[68px]" value={form.address} onChange={(e) => patch("address", e.target.value)} />
              </Field>
              <Field label="GSTIN">
                <input className="input" value={form.gstin} onChange={(e) => patch("gstin", e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card className="p-4 md:p-5">
            <SectionHead title="Pricing, purity &amp; taxation" subtitle="Defaults applied inside the calculators and invoices" action={<Percent className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="GST %">
                <input type="number" step="0.1" className="input" value={form.gstPct} onChange={(e) => patch("gstPct", Number(e.target.value))} />
              </Field>
              <Field label="Default making %">
                <input type="number" step="0.5" className="input" value={form.defaultMakingPct} onChange={(e) => patch("defaultMakingPct", Number(e.target.value))} />
              </Field>
              <Field label="Default wastage %">
                <input type="number" step="0.5" className="input" value={form.defaultWastagePct} onChange={(e) => patch("defaultWastagePct", Number(e.target.value))} />
              </Field>
              <Field label="Making charge mode">
                <select className="input" value={form.makingChargeMode} onChange={(e) => patch("makingChargeMode", e.target.value as Settings["makingChargeMode"])}>
                  <option value="fixed">Fixed amount</option>
                  <option value="per_gram">Per gram</option>
                </select>
              </Field>
              <Field label="Low stock threshold" hint="Alerts when quantity falls to this level">
                <input type="number" min="0" className="input" value={form.lowStockThreshold} onChange={(e) => patch("lowStockThreshold", Number(e.target.value))} />
              </Field>
              <Field label="Currency" hint="Indian Rupee — statutory for GST invoicing">
                <select className="input" value={form.currency} onChange={(e) => patch("currency", e.target.value)}>
                  <option value="INR">INR — Indian Rupee (₹)</option>
                </select>
              </Field>
            </div>

            <div className="mt-4 rounded-xl border border-line bg-sand/50 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Reference purity rates (₹ / g)</p>
                <button className="text-[10px] font-semibold text-gold-deep hover:underline" onClick={() => window.location.assign("/metal-rates")}>
                  Update board rates
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["925 Silver", "999 Silver", "24K", "22K", "18K"] as const).map((k) => (
                  <Field key={k} label={k}>
                    <input
                      type="number"
                      className="input"
                      value={form.purityRates?.[k] ?? 0}
                      onChange={(e) => patch("purityRates", { ...form.purityRates, [k]: Number(e.target.value) })}
                    />
                  </Field>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">
                Reference values only — each piece keeps the MRP and selling price you enter in inventory.
              </p>
            </div>
          </Card>

          <Card className="p-4 md:p-5">
            <SectionHead title="Invoice customization" subtitle="Numbering and print terms for every tax invoice" action={<ReceiptText className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Invoice prefix" hint={`Example: ${form.invoicePrefix}-2026-0001`}>
                <input className="input" value={form.invoicePrefix} onChange={(e) => patch("invoicePrefix", e.target.value.toUpperCase())} />
              </Field>
              <Field label="Invoice notes">
                <input className="input" value={form.invoiceNotes} onChange={(e) => patch("invoiceNotes", e.target.value)} />
              </Field>
              <Field label="Terms & conditions" className="sm:col-span-2">
                <textarea className="input min-h-[72px]" value={form.invoiceTerms} onChange={(e) => patch("invoiceTerms", e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-3.5">
          <Card className="border-ink bg-ink p-5 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-soft" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Plan</p>
            </div>
            <p className="mt-2 font-display text-2xl">Atelier Pro</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">Unlimited inventory, multi-user access, live gold-rate pricing and GST invoicing.</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="gold">Unlimited pieces</Badge>
              <Badge tone="gold">4 user roles</Badge>
            </div>
            <div className="mt-4 border-t border-white/10 pt-3 text-[11px] text-white/60">
              <div className="flex justify-between"><span>Stock value</span><span className="text-white">Live</span></div>
              <div className="mt-1 flex justify-between"><span>Next renewal</span><span className="text-white">30 Nov 2027</span></div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-4 pt-4">
              <SectionHead title="Roles &amp; permissions" subtitle="Access control per team member" />
              <Users className="h-4 w-4 text-gold-deep" />
            </div>
            <div className="mt-2 divide-y divide-line">
              {form.rolePermissions?.map((role) => (
                <div key={role.role} className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5 text-gold-deep" /> {role.role}
                    </p>
                    <Badge tone={role.role === "Owner" ? "dark" : "neutral"}>{role.role === "Owner" ? "Full access" : "Scoped"}</Badge>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {role.permissions.map((perm) => (
                      <span key={perm} className="rounded-md bg-sand px-1.5 py-0.5 text-[9.5px] text-muted">{perm}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="border-t border-line px-4 py-2.5 text-[10px] leading-relaxed text-muted">
              The signed-in owner can invite managers and sales executives from the team panel. Permissions are enforced module-wise.
            </p>
          </Card>

          <Card className="p-4">
            <SectionHead title="Team accounts" subtitle="Logins for your team — the owner account is the admin" action={<UserPlus className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-3 space-y-2">
              {team.map((member, index) => (
                <div key={index} className="rounded-xl border border-line p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Account {index + 1}</span>
                    <Badge tone={member.role === "Owner" ? "dark" : "neutral"}>{member.role === "Owner" ? "Admin · Owner" : member.role}</Badge>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <input className="input" value={member.name} placeholder="Full name" onChange={(e) => patchMember(index, "name", e.target.value)} />
                    <input className="input" type="email" value={member.email} placeholder="name@email.com" onChange={(e) => patchMember(index, "email", e.target.value)} />
                    <select
                      className="input"
                      value={member.role}
                      disabled={member.role === "Owner"}
                      onChange={(e) => patchMember(index, "role", e.target.value)}
                    >
                      <option value="Owner">Owner (admin)</option>
                      <option value="Manager">Manager</option>
                      <option value="Sales Executive">Sales Executive</option>
                      <option value="Accounts">Accounts</option>
                    </select>
                  </div>
                  {member.role !== "Owner" && (
                    <button className="mt-1.5 text-[10px] font-semibold text-wine hover:underline" onClick={() => removeMember(index)}>
                      Remove account
                    </button>
                  )}
                </div>
              ))}
              <button className="btn-ghost w-full justify-start" onClick={addMember}>
                <UserPlus className="h-4 w-4" /> Add account
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              The owner account is the admin and cannot be removed. Other accounts get the access of their role.
            </p>
          </Card>

          <Card className="p-4">
            <SectionHead title="Backup &amp; data" subtitle="Your records belong to you" action={<DatabaseBackup className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-3 space-y-2">
              <button className="btn-ghost w-full justify-start" onClick={exportBackup}>
                <Download className="h-4 w-4" /> Export full backup (JSON)
              </button>
              <button className="btn-ghost w-full justify-start" onClick={exportInventory}>
                <FileSpreadsheet className="h-4 w-4" /> Export inventory (Excel)
              </button>
              <button className="btn-ghost w-full justify-start text-wine hover:border-red-200 hover:bg-red-50" onClick={resetDemo}>
                <RotateCcw className="h-4 w-4" /> Reset all business data
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              Stored in your Cloudflare D1 database. Historical purchase costs and sale profits are immutable once recorded.
            </p>
          </Card>

          <Card className="p-4">
            <SectionHead title="Business snapshot" subtitle="What your records currently hold" action={<Landmark className="h-4 w-4 text-gold-deep" />} />
            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex justify-between"><span className="text-muted">GST rate</span><span className="font-semibold">{form.gstPct}%</span></div>
              <div className="flex justify-between"><span className="text-muted">Low stock alert</span><span className="font-semibold">{form.lowStockThreshold} units</span></div>
              <div className="flex justify-between"><span className="text-muted">925 silver reference</span><span className="font-semibold">{inr(form.purityRates?.["925 Silver"] ?? form.purityRates?.["24K"] ?? 0)}/g</span></div>
              <div className="flex justify-between"><span className="text-muted">Invoice series</span><span className="font-semibold">{form.invoicePrefix}-2026-####</span></div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
