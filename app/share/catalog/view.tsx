"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { cls, inr } from "@/lib/format";

type PublicProduct = {
  name: string;
  category: string;
  purity: string;
  image: string;
  price: number;
};

type PublicCatalogData = {
  business: { name: string; tagline: string; phone: string };
  products: PublicProduct[];
};

export function PublicCatalog() {
  const [data, setData] = useState<PublicCatalogData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/public/catalog", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load the collection.");
        return res.json();
      })
      .then((json: PublicCatalogData) => live && setData(json))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Could not load the collection."));
    return () => {
      live = false;
    };
  }, []);

  const products = data?.products ?? [];

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).filter(Boolean),
    [products]
  );

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products.filter((p) => {
      if (category && p.category !== category) return false;
      if (needle && !p.name.toLowerCase().includes(needle) && !p.category.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [products, q, category]);

  const business = data?.business;

  return (
    <main className="min-h-screen bg-sand pb-16">
      <header className="border-b border-line bg-ink px-4 py-8 text-center text-white">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl2 border border-gold/50 bg-white/5 font-display text-lg text-gold-soft">
          TJ
        </div>
        <h1 className="mt-3 font-display text-3xl tracking-tight">{business?.name ?? "Trishul Jewels"}</h1>
        {business?.tagline ? (
          <p className="mt-1 text-[10.5px] uppercase tracking-[0.22em] text-gold-soft">{business.tagline}</p>
        ) : null}
        <p className="mt-4 text-xs text-white/60">Available pieces</p>
        {business?.phone ? (
          <p className="mt-1 text-xs text-white/75">Call or WhatsApp {business.phone}</p>
        ) : null}
      </header>

      <div className="mx-auto max-w-6xl px-4">
        {!data && !error ? (
          <div className="grid gap-3.5 pt-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-xl2 bg-white/70" />
            ))}
          </div>
        ) : error ? (
          <p className="mt-8 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">{error}</p>
        ) : products.length === 0 ? (
          <p className="mt-8 rounded-xl border border-line bg-white px-4 py-10 text-center text-sm text-muted">
            No pieces are available right now. Please check back soon.
          </p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search product name…"
                  className="input pl-9"
                  aria-label="Search products"
                />
              </div>
              <span className="ml-auto text-[11px] uppercase tracking-[0.14em] text-muted">
                {visible.length} {visible.length === 1 ? "piece" : "pieces"}
              </span>
            </div>

            {categories.length > 1 && (
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => setCategory("")}
                  className={cls(
                    "whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                    category === "" ? "border-ink bg-ink text-white" : "border-line bg-white text-muted"
                  )}
                >
                  All pieces
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(category === c ? "" : c)}
                    className={cls(
                      "whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                      category === c ? "border-ink bg-ink text-white" : "border-line bg-white text-muted"
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}

            {visible.length === 0 ? (
              <p className="mt-6 rounded-xl border border-line bg-white px-4 py-10 text-center text-sm text-muted">
                No pieces match this search.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {visible.map((p, i) => (
                  <article key={`${p.name}-${i}`} className="card overflow-hidden">
                    <div className="aspect-[4/5] w-full overflow-hidden bg-sand">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-sand to-gold-light/50 text-gold-deep">
                          <Sparkles className="h-6 w-6" />
                          <span className="text-[10px] uppercase tracking-[0.18em]">Photo coming soon</span>
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="line-clamp-2 font-display text-[14px] leading-snug tracking-tight">{p.name}</p>
                      <p className="mt-1 truncate text-[10px] uppercase tracking-[0.12em] text-muted">
                        {[p.category, p.purity].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-2.5 border-t border-line pt-2 font-display text-[17px]">{inr(p.price)}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <p className="mt-10 text-center text-[11px] text-muted">
        {business?.name ?? "Trishul Jewels"} · Prices are for the selling price shown. Contact us to order.
      </p>
    </main>
  );
}
