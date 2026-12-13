import { getDb, latestRates, mapProduct, nextSku, logMovement } from "@/lib/db";
import { bad, ok } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [Number(id)]);
  if (!row) return bad("Product not found.", 404);
  const sku = await nextSku(String(row.category), String(row.purity));
  const maxRow = await db.get<{ m: number }>("SELECT COALESCE(MAX(id),0) AS m FROM products");
  const newId = Number(maxRow?.m ?? 0) + 1;
  const name = `${row.name} (Copy)`;
  await db.run(
    `INSERT INTO products (id, sku, name, category, type, purity, images, gross_weight, net_gold_weight, stone_weight, diamond_weight,
      making_charges, making_type, wastage_pct, diamond_rate, stone_cost, mrp, selling_price, purchase_price, purchase_breakdown, stock_qty, status, date_added, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newId,
      sku,
      name,
      String(row.category),
      String(row.type ?? ""),
      String(row.purity ?? "925 Silver"),
      String(row.images ?? "[]"),
      Number(row.gross_weight ?? 0),
      Number(row.net_gold_weight ?? 0),
      Number(row.stone_weight ?? 0),
      Number(row.diamond_weight ?? 0),
      Number(row.making_charges ?? 0),
      String(row.making_type ?? "fixed"),
      Number(row.wastage_pct ?? 0),
      Number(row.diamond_rate ?? 0),
      Number(row.stone_cost ?? 0),
      Number(row.mrp ?? 0),
      Number(row.selling_price ?? 0),
      Number(row.purchase_price ?? 0),
      String(row.purchase_breakdown ?? ""),
      Number(row.stock_qty ?? 0),
      Number(row.stock_qty) > 0 ? "Available" : "Sold",
      new Date().toISOString().slice(0, 10),
      String(row.notes ?? ""),
    ]
  );
  await logMovement(db, {
    product_id: newId,
    sku,
    name,
    type: "IN",
    qty: Number(row.stock_qty),
    reason: `Duplicated from ${row.sku}`,
    ref: sku,
  });
  const created = mapProduct(
    (await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [newId])) as Record<string, unknown>,
    await latestRates()
  );
  return ok({ product: created }, 201);
}
