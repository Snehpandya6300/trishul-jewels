import { getDb, latestRates, mapProduct, nextSku, logMovement } from "@/lib/db";
import { bad, body, num, ok, requireField, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const rates = await latestRates();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const category = url.searchParams.get("category") ?? "";
  const purity = url.searchParams.get("purity") ?? "";
  const status = url.searchParams.get("status") ?? "";
  const sort = url.searchParams.get("sort") ?? "date_desc";
  const minWeight = Number(url.searchParams.get("minWeight") ?? 0);
  const maxWeight = Number(url.searchParams.get("maxWeight") ?? 0);
  const minPrice = Number(url.searchParams.get("minPrice") ?? 0);
  const maxPrice = Number(url.searchParams.get("maxPrice") ?? 0);

  const rows = await db.all<Record<string, unknown>>("SELECT * FROM products ORDER BY id DESC");
  let products = rows.map((r) => mapProduct(r, rates));

  if (q) products = products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  if (category) products = products.filter((p) => p.category === category);
  if (purity) products = products.filter((p) => p.purity === purity);
  if (status) products = products.filter((p) => p.status === status);
  if (minWeight > 0) products = products.filter((p) => p.net_gold_weight >= minWeight);
  if (maxWeight > 0) products = products.filter((p) => p.net_gold_weight <= maxWeight);
  if (minPrice > 0) products = products.filter((p) => (p.selling_price ?? 0) >= minPrice);
  if (maxPrice > 0) products = products.filter((p) => (p.selling_price ?? 0) <= maxPrice);

  const sorters: Record<string, (a: typeof products[number], b: typeof products[number]) => number> = {
    date_desc: (a, b) => b.date_added.localeCompare(a.date_added) || b.id - a.id,
    date_asc: (a, b) => a.date_added.localeCompare(b.date_added) || a.id - b.id,
    price_desc: (a, b) => (b.selling_price ?? 0) - (a.selling_price ?? 0),
    price_asc: (a, b) => (a.selling_price ?? 0) - (b.selling_price ?? 0),
    name_asc: (a, b) => a.name.localeCompare(b.name),
    name_desc: (a, b) => b.name.localeCompare(a.name),
    weight_desc: (a, b) => b.net_gold_weight - a.net_gold_weight,
    category: (a, b) => a.category.localeCompare(b.category),
  };
  products = [...products].sort(sorters[sort] ?? sorters.date_desc);

  const stats = {
    count: products.length,
    totalQty: products.reduce((s, p) => s + p.stock_qty, 0),
    goldWeight: Math.round(products.reduce((s, p) => s + p.net_gold_weight * p.stock_qty, 0) * 100) / 100,
    diamondWeight: Math.round(products.reduce((s, p) => s + p.diamond_weight * p.stock_qty, 0) * 100) / 100,
    stockValue: Math.round(products.reduce((s, p) => s + (p.market_value ?? 0) * p.stock_qty, 0)),
    costValue: Math.round(products.reduce((s, p) => s + p.purchase_price * p.stock_qty, 0)),
  };

  return ok({ products, stats, latestRates: rates });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const db = getDb();
    const rates = await latestRates();
    const name = str(payload.name).trim();
    const category = str(payload.category).trim();
    requireField(name, "Product name is required.");
    requireField(category, "Jewellery category is required.");

    const purity = str(payload.purity, "925 Silver");
    const net = Math.max(0, num(payload.net_gold_weight));
    const gross = Math.max(net, num(payload.gross_weight, net));
    const stock = Math.max(0, Math.floor(num(payload.stock_qty, 1)));
    const purchasePrice = Math.max(0, num(payload.purchase_price));
    const sku = str(payload.sku).trim() || (await nextSku(category, purity));
    requireField(!(await db.get("SELECT 1 FROM products WHERE sku = ?", [sku])), `Item code ${sku} already exists.`);

    const wastage = Math.max(0, num(payload.wastage_pct));
    const making = Math.max(0, num(payload.making_charges));
    const makingType = payload.making_type === "per_gram" ? "per_gram" : "fixed";
    const diamondWeight = Math.max(0, num(payload.diamond_weight));
    const diamondRate = Math.max(0, num(payload.diamond_rate, rates.diamond));
    const stoneCost = Math.max(0, num(payload.stone_cost));
    const stoneWeight = Math.max(0, num(payload.stone_weight));
    const images = Array.isArray(payload.images) ? (payload.images as string[]).slice(0, 6) : [];

    const mrp = Math.max(0, num(payload.mrp)) || Math.max(0, num(payload.selling_price));
    const sellingPrice = Math.max(0, num(payload.selling_price)) || mrp;
    if (mrp <= 0) return bad("MRP is required.");
    if (sellingPrice <= 0) return bad("Selling price is required.");
    const breakdown = { mrp, sellingPrice, purchasePrice };

    const res = await db.run(
      `INSERT INTO products (sku, name, category, type, purity, images, gross_weight, net_gold_weight, stone_weight, diamond_weight,
        making_charges, making_type, wastage_pct, diamond_rate, stone_cost, mrp, selling_price, purchase_price, purchase_breakdown, stock_qty, status, date_added, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku,
        name,
        category,
        str(payload.type, "Modern"),
        purity,
        JSON.stringify(images),
        gross,
        net,
        stoneWeight,
        diamondWeight,
        making,
        makingType,
        wastage,
        diamondRate,
        stoneCost,
        mrp,
        sellingPrice,
        purchasePrice,
        JSON.stringify({ ...breakdown, capturedOn: new Date().toISOString().slice(0, 10), total: purchasePrice }),
        stock,
        stock === 0 ? "Sold" : str(payload.status, "Available"),
        str(payload.date_added, new Date().toISOString().slice(0, 10)),
        str(payload.notes),
      ]
    );
    const id = Number(res.lastInsertRowid);
    if (stock > 0) {
      await logMovement(db, {
        product_id: id,
        sku,
        name,
        type: "IN",
        qty: stock,
        reason: "New product added to inventory",
        ref: sku,
      });
    }
    const created = mapProduct(
      (await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [id])) as Record<string, unknown>,
      rates
    );
    return ok({ product: created }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not save the product.");
  }
}
