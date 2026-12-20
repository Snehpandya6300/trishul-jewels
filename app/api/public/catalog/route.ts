import { getDb, getSettingsRaw, latestRates, mapProduct } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public read-only catalog: in-stock pieces with photo, name, category, purity and selling price only. */
export async function GET() {
  const db = getDb();
  const rates = await latestRates();
  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM products WHERE stock_qty > 0 AND status != 'Sold' ORDER BY id DESC"
  );
  const settings = await getSettingsRaw();

  const products = rows
    .map((r) => mapProduct(r, rates))
    .filter((p) => p.stock_qty > 0 && p.status !== "Sold")
    .map((p) => ({
      name: p.name,
      category: p.category,
      purity: p.purity,
      image: p.images[0] ?? "",
      price: p.selling_price ?? 0,
    }));

  return Response.json(
    {
      business: {
        name: String(settings.businessName ?? "Trishul Jewels"),
        tagline: String(settings.tagline ?? ""),
        phone: String(settings.phone ?? ""),
      },
      products,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
