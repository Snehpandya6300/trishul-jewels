"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, ArrowLeft } from "lucide-react";
import { useApi } from "@/lib/client";
import { ct, gm, inr } from "@/lib/format";
import type { Product, Settings } from "@/lib/types";

export default function ProductTagsPage() {
  const [ids, setIds] = useState<number[] | null>(null);
  const { data } = useApi<{ products: Product[] }>("/api/products?sort=date_desc");
  const { data: settingsData } = useApi<{ settings: Settings }>("/api/settings");
  const [qr, setQr] = useState<Record<number, string>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("ids");
    setIds(raw ? raw.split(",").map(Number).filter(Boolean) : []);
  }, []);

  const selected = (data?.products ?? []).filter((p) => (ids && ids.length ? ids.includes(p.id) : true)).slice(0, 48);
  const business = settingsData?.settings;

  useEffect(() => {
    let cancelled = false;
    async function build() {
      const out: Record<number, string> = {};
      for (const p of selected) {
        out[p.id] = await QRCode.toDataURL(`${window.location.origin}/catalog?q=${encodeURIComponent(p.sku)}`, {
          margin: 1,
          width: 180,
          color: { dark: "#16130F", light: "#FFFFFF" },
        });
      }
      if (!cancelled) setQr(out);
    }
    if (selected.length) void build();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.products.length, ids?.join(","), settingsData]);

  return (
    <div className="min-h-screen bg-sand px-4 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">Trishul Jewels</p>
          <h1 className="font-display text-2xl">Printable product tags</h1>
          <p className="text-xs text-muted">{selected.length} tags · 50 × 30 mm recommended · QR links to the live product</p>
        </div>
        <div className="flex gap-2">
          <a href="/catalog" className="btn-ghost btn-sm"><ArrowLeft className="h-3.5 w-3.5" /> Back to catalog</a>
          <button className="btn-primary btn-sm" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print tags</button>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-2">
        {selected.map((p) => (
          <div key={p.id} className="break-inside-avoid overflow-hidden rounded-lg border border-line bg-white p-2.5 print:border-ink/20">
            <div className="flex items-start justify-between gap-2 border-b border-dashed border-line pb-1.5">
              <div className="min-w-0">
                <p className="text-[7px] font-semibold uppercase tracking-[0.2em] text-gold">{business?.businessName ?? "Trishul Jewels"}</p>
                <p className="mt-0.5 truncate text-[9.5px] font-bold leading-tight">{p.name}</p>
              </div>
              {qr[p.id] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr[p.id]} alt={`QR ${p.sku}`} className="h-11 w-11 shrink-0" />
              )}
            </div>
            <div className="mt-1.5 flex items-end justify-between">
              <div className="text-[7.5px] leading-relaxed text-muted">
                <p className="font-semibold text-ink">{p.sku}</p>
                <p>{p.purity}{p.net_gold_weight > 0 ? ` · ${gm(p.net_gold_weight)}` : " · per piece"}{p.diamond_weight > 0 ? ` · ${ct(p.diamond_weight)}` : ""}</p>
              </div>
              <div className="text-right">
                <p className="text-[6.5px] leading-none text-muted line-through">MRP {inr(p.mrp ?? 0, { compact: true })}</p>
                <p className="font-display text-[13px] font-semibold">{inr(p.selling_price ?? 0, { compact: true })}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {ids && ids.length > 0 && selected.length === 0 && (
        <p className="no-print mx-auto mt-10 max-w-md text-center text-sm text-muted">No matching products for these tags.</p>
      )}
    </div>
  );
}
