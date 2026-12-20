"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Download,
  Grid3x3,
  LayoutList,
  Link2,
  Printer,
  QrCode,
  Search,
  Share2,
  Sparkles,
} from "lucide-react";
import { toast, useApi } from "@/lib/client";
import { CATEGORIES, cls, ct, formatDate, gm, inr, num } from "@/lib/format";
import type { GoldRates } from "@/lib/calc";
import type { Product, Settings } from "@/lib/types";
import { Badge, Card, EmptyState, Modal, PageHeader, SearchBox, SectionHead, Segmented, Skeleton, Thumb } from "@/components/ui";

type ProductsResponse = { products: Product[]; latestRates: GoldRates; stats: { count: number; totalQty: number } };

export default function CatalogPage() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("date_desc");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [active, setActive] = useState<Product | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQ(initial);
  }, []);

  const url = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    p.set("sort", sort);
    return `/api/products?${p.toString()}`;
  }, [q, category, sort]);

  const { data, loading } = useApi<ProductsResponse>(url);
  const { data: settingsData } = useApi<{ settings: Settings }>("/api/settings");
  const business = settingsData?.settings;
  const gstPct = Number(business?.gstPct ?? 3);

  function openProduct(p: Product) {
    setActive(p);
    setImageIndex(0);
  }

  const publicLink = typeof window !== "undefined" ? `${window.location.origin}/share/catalog` : "/share/catalog";

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(publicLink);
      toast("Public catalog link copied. Anyone with this link can view it.");
    } catch {
      toast(`Copy this link to share the catalog: ${publicLink}`, "info");
    }
  }

  function downloadDetails(p: Product) {
    const image = p.images[0] ?? "";
    const rows = [
      ["Item code", p.sku],
      ["Product", p.name],
      ["Category", `${p.category} · ${p.type}`],
      ["Purity", p.purity],
      ["Gross weight", gm(p.gross_weight)],
      ["Net metal weight", p.net_gold_weight > 0 ? gm(p.net_gold_weight) : "Priced per piece"],
      ["Diamond weight", p.diamond_weight ? ct(p.diamond_weight) : "—"],
      ["Stone weight", p.stone_weight ? gm(p.stone_weight) : "—"],
      ["Making charges", inr(p.making_charges)],
      ["Wastage", `${num(p.wastage_pct, 1)}%`],
      ["MRP", inr(p.mrp ?? 0)],
      ["Selling price", inr(p.selling_price ?? 0)],
      ["GST", `${gstPct}% extra at billing`],
      ["Availability", p.status],
    ];
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${p.name} · ${p.sku}</title>
      <style>body{font-family:Georgia,serif;background:#F7F4EE;color:#16130F;margin:0;padding:48px}
      .sheet{max-width:640px;margin:auto;background:#fff;border:1px solid #E7E0D3;padding:40px}
      .brand{font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#B08D4F}
      h1{font-weight:400;font-size:30px;margin:10px 0 4px}.sku{font-size:12px;color:#7A736A;letter-spacing:.1em}
      img{width:100%;max-height:340px;object-fit:cover;margin:24px 0;border:1px solid #E7E0D3}
      table{width:100%;border-collapse:collapse;font-family:Helvetica,Arial,sans-serif;font-size:13px}
      td{padding:9px 0;border-bottom:1px solid #F0EBE1;color:#7A736A}td:last-child{text-align:right;color:#16130F;font-weight:600}
      .price{margin-top:24px;font-size:26px}.note{margin-top:28px;font-size:11px;color:#7A736A;line-height:1.6}</style></head>
      <body><div class="sheet"><div class="brand">${business?.businessName ?? "Trishul Jewels"} · ${business?.tagline ?? ""}</div>
      <h1>${p.name}</h1><div class="sku">${p.sku}</div>${image ? `<img src="${image}" alt="">` : ""}
      <table>${rows.slice(1, 14).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>
      <div class="price">${inr(p.selling_price ?? 0)}</div>
      <div class="note">${business?.invoiceTerms ?? ""}<br/>${business?.address ?? ""} · ${business?.phone ?? ""}</div>
      </div></body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${p.sku}-spec-sheet.html`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast("Product details downloaded.");
  }

  const products = data?.products ?? [];

  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="The Showroom"
        title="Jewellery catalog"
        description="A visual presentation of every piece — share it with clients, print tags, or send a single product sheet."
        actions={
          <>
            <button className="btn-ghost" onClick={() => setShareOpen(true)}>
              <Share2 className="h-4 w-4" /> <span className="hidden sm:inline">Share catalog</span>
            </button>
            <Link href="/inventory" className="btn-primary">
              Manage inventory <ArrowUpRight className="h-4 w-4" />
            </Link>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search item code or product name…" className="w-full sm:w-72" />
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "grid", label: "Gallery" },
              { value: "table", label: "Table" },
            ]}
          />
          <select className="input ml-auto w-auto py-2 text-xs" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="date_desc">Newest arrivals</option>
            <option value="price_desc">Price: high to low</option>
            <option value="price_asc">Price: low to high</option>
            <option value="name_asc">Name A–Z</option>
            <option value="category">Category</option>
          </select>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-3.5 py-2.5">
          <button
            onClick={() => setCategory("")}
            className={cls(
              "whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
              category === "" ? "border-ink bg-ink text-white" : "border-line bg-white text-muted hover:border-ink/30"
            )}
          >
            All pieces
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(category === c ? "" : c)}
              className={cls(
                "whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                category === c ? "border-ink bg-ink text-white" : "border-line bg-white text-muted hover:border-gold hover:text-gold-deep"
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </Card>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-[0.14em] text-muted">
          {loading ? "Curating…" : `${products.length} pieces in the catalog`}
        </p>
        <Link href="/catalog/tags" className="flex items-center gap-1.5 text-[11px] font-semibold text-gold-deep hover:underline">
          <QrCode className="h-3.5 w-3.5" /> Print product tags
        </Link>
      </div>

      {loading && !data ? (
        <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
        </div>
      ) : products.length === 0 ? (
        <Card className="mt-3">
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="Nothing in this view"
            description="Try a different category or search term, or add a new piece to the showcase."
            action={<Link href="/inventory" className="btn-primary btn-sm">Add jewellery</Link>}
          />
        </Card>
      ) : view === "grid" ? (
        <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => {
            const image = p.images[0];
            return (
              <article
                key={p.id}
                className="group card overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:shadow-lift"
              >
                <button onClick={() => openProduct(p)} className="relative block w-full overflow-hidden bg-sand text-left">
                  <div className="aspect-[4/5] w-full overflow-hidden">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={image}
                        alt={p.name}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-sand to-gold-light/50 text-gold-deep">
                        <Sparkles className="h-6 w-6" />
                        <span className="text-[10px] uppercase tracking-[0.18em]">Photograph pending</span>
                      </div>
                    )}
                  </div>
                  <div className="absolute left-2.5 top-2.5 flex flex-col gap-1.5">
                    <Badge tone="gold">{p.purity}</Badge>
                    {p.diamond_weight > 0 && (
                      <span className="inline-flex w-fit items-center gap-1 rounded-full border border-white/40 bg-white/85 px-2 py-0.5 text-[9.5px] font-semibold text-ink backdrop-blur">
                        ✦ {ct(p.diamond_weight)}
                      </span>
                    )}
                  </div>
                  <span className="absolute right-2.5 top-2.5">
                    <Badge tone={p.status === "Available" ? "green" : p.status === "Reserved" ? "gold" : "neutral"} dot>
                      {p.status}
                    </Badge>
                  </span>
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-ink/75 via-ink/20 to-transparent px-3 pb-2.5 pt-10 opacity-0 transition group-hover:opacity-100">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90">View piece</span>
                    <ArrowUpRight className="h-4 w-4 text-white" />
                  </div>
                </button>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-[15px] tracking-tight">{p.name}</p>
                      <p className="mt-0.5 truncate text-[10px] uppercase tracking-[0.12em] text-muted">
                        {p.sku} · {p.category}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-muted">
                    <span>{gm(p.net_gold_weight)} gold</span>
                    {p.stone_weight > 0 && <span>{gm(p.stone_weight)} stones</span>}
                    {p.diamond_weight > 0 && <span>{ct(p.diamond_weight)} diamond</span>}
                  </div>
                  <div className="mt-3 flex items-end justify-between border-t border-line pt-2.5">
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.12em] text-muted">Selling price</p>
                      <p className="font-display text-[17px]">{inr(p.selling_price ?? 0)}</p>
                      <p className="text-[10px] text-muted line-through">MRP {inr(p.mrp ?? 0)}</p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => downloadDetails(p)}
                        className="rounded-lg border border-line p-1.5 text-muted transition hover:border-gold hover:text-gold-deep"
                        title="Download details"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <Link
                        href={`/catalog/tags?ids=${p.id}`}
                        className="rounded-lg border border-line p-1.5 text-muted transition hover:border-gold hover:text-gold-deep"
                        title="Print tag"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Card className="mt-3 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-line bg-sand/40">
                <tr>
                  <th className="th">Piece</th>
                  <th className="th">Category</th>
                  <th className="th">Purity</th>
                  <th className="th text-right">Metal</th>
                  <th className="th text-right">Diamond</th>
                  <th className="th text-right">Making</th>
                  <th className="th text-right">Price</th>
                  <th className="th">Availability</th>
                  <th className="th text-right">Sheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.map((p) => (
                  <tr key={p.id} className="transition hover:bg-sand/40">
                    <td className="td">
                      <button onClick={() => openProduct(p)} className="flex items-center gap-2.5 text-left">
                        <Thumb src={p.images[0]} alt={p.name} className="h-10 w-10 shrink-0" />
                        <div>
                          <p className="text-[12.5px] font-semibold">{p.name}</p>
                          <p className="text-[10px] text-muted">{p.sku}</p>
                        </div>
                      </button>
                    </td>
                    <td className="td text-[12px]">{p.category}</td>
                    <td className="td"><Badge tone="gold">{p.purity}</Badge></td>
                    <td className="td text-right">{p.net_gold_weight > 0 ? gm(p.net_gold_weight) : <span className="text-muted">—</span>}</td>
                    <td className="td text-right">{p.diamond_weight ? ct(p.diamond_weight) : "—"}</td>
                    <td className="td text-right">{inr(p.making_charges)}</td>
                    <td className="td text-right">
                      <p className="font-bold">{inr(p.selling_price ?? 0)}</p>
                      <p className="text-[10px] text-muted line-through">MRP {inr(p.mrp ?? 0)}</p>
                    </td>
                    <td className="td"><Badge tone={p.status === "Available" ? "green" : "gold"} dot>{p.status}</Badge></td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => downloadDetails(p)} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Download details">
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <Link href={`/catalog/tags?ids=${p.id}`} className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink" title="Print tag">
                          <Printer className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* product detail */}
      <Modal open={Boolean(active)} onClose={() => setActive(null)} size="lg" title={active?.name ?? ""} description={active ? `${active.sku} · ${active.category}` : ""}>
        {active && (
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <div className="overflow-hidden rounded-xl border border-line bg-sand">
                <div className="aspect-square w-full">
                  {active.images[imageIndex] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={active.images[imageIndex]} alt={active.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted">No photograph</div>
                  )}
                </div>
              </div>
              {active.images.length > 1 && (
                <div className="mt-2 flex gap-2">
                  {active.images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setImageIndex(i)}
                      className={cls("h-14 w-14 overflow-hidden rounded-lg border", i === imageIndex ? "border-gold" : "border-line")}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt={`View ${i + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="btn-ghost btn-sm" onClick={() => downloadDetails(active)}>
                  <Download className="h-3.5 w-3.5" /> Details
                </button>
                <Link href={`/catalog/tags?ids=${active.id}`} className="btn-ghost btn-sm">
                  <QrCode className="h-3.5 w-3.5" /> Tag
                </Link>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="gold">{active.purity}</Badge>
                <Badge tone={active.status === "Available" ? "green" : "gold"} dot>{active.status}</Badge>
                <Badge>{active.type}</Badge>
              </div>
              <p className="mt-3 text-[11px] text-muted line-through">MRP {inr(active.mrp ?? 0)}</p>
              <p className="mt-0.5 font-display text-3xl">{inr(active.selling_price ?? 0)}</p>
              <p className="text-[10px] text-muted">
                {active.mrp > active.selling_price
                  ? `You save ${inr(active.mrp - active.selling_price)} (${Math.round(((active.mrp - active.selling_price) / active.mrp) * 100)}%)`
                  : "Sold at MRP"} · GST {gstPct}% extra
              </p>

              <dl className="mt-4 space-y-0 text-[12px]">
                {[
                  ...(active.gross_weight > 0 ? [["Gross weight", gm(active.gross_weight)] as [string, string]] : []),
                  ...(active.net_gold_weight > 0 ? [["Net metal weight", gm(active.net_gold_weight)] as [string, string]] : []),
                  ...(active.diamond_weight > 0 ? [["Diamond weight", ct(active.diamond_weight)] as [string, string]] : []),
                  ["MRP", inr(active.mrp ?? 0)],
                  ["Selling price", inr(active.selling_price ?? 0)],
                  ["Added on", formatDate(active.date_added, "long")],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between border-b border-line py-2">
                    <dt className="text-muted">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                ))}
              </dl>

              {active.notes && <p className="mt-3 rounded-lg bg-sand px-3 py-2 text-[11px] leading-relaxed text-muted">{active.notes}</p>}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/sales?new=1" className="btn-primary btn-sm">Sell this piece</Link>
                <button className="btn-ghost btn-sm" onClick={copyShareLink}>
                  <Link2 className="h-3.5 w-3.5" /> Copy catalog link
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* share catalog */}
      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share your catalog"
        description="Send this link to clients, or print tags for the showroom display."
        footer={<button className="btn-primary" onClick={copyShareLink}><Link2 className="h-4 w-4" /> Copy link</button>}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-sand/60 p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Public catalog link (no passcode needed)</p>
            <p className="mt-1 break-all text-[12px] font-medium">{publicLink}</p>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            This public link shows only pieces that are in stock: photo, name, category, purity and selling price. It does not show purchase price, stock count, customers, sales or any other data.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/catalog/tags" className="btn-ghost justify-start"><QrCode className="h-4 w-4" /> Printable QR tags</Link>
            <button className="btn-ghost justify-start" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print this view</button>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            The catalog always reflects live inventory, the MRP on each tag and the selling price you set. Nothing is recalculated behind your back.
          </p>
        </div>
      </Modal>
    </div>
  );
}
