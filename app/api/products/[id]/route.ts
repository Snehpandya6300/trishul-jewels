import { getDb, latestRates, mapProduct, logMovement, type DbApi } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const row = await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [Number(id)]);
  if (!row) return bad("Product not found.", 404);
  const movements = await db.all(
    "SELECT * FROM stock_movements WHERE product_id = ? ORDER BY date DESC, id DESC LIMIT 25",
    [Number(id)]
  );
  const sales = await db.all(
    `SELECT s.invoice_no, s.date, s.customer_name, i.qty, i.selling_price, i.profit
     FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE i.product_id = ? ORDER BY s.date DESC LIMIT 10`,
    [Number(id)]
  );
  return ok({ product: mapProduct(row, await latestRates()), movements, sales });
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const db: DbApi = getDb();
    const existing = await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [Number(id)]);
    if (!existing) return bad("Product not found.", 404);
    const payload = await body<Record<string, unknown>>(req);
    const rates = await latestRates();

    const next = {
      name: str(payload.name, String(existing.name)),
      sku: str(payload.sku, String(existing.sku)).trim(),
      category: str(payload.category, String(existing.category)),
      type: str(payload.type, String(existing.type)),
      purity: str(payload.purity, String(existing.purity)),
      images: Array.isArray(payload.images)
        ? (payload.images as string[]).slice(0, 6)
        : (JSON.parse(String(existing.images)) as string[]),
      gross_weight: Math.max(0, num(payload.gross_weight, Number(existing.gross_weight))),
      net_gold_weight: Math.max(0, num(payload.net_gold_weight, Number(existing.net_gold_weight))),
      stone_weight: Math.max(0, num(payload.stone_weight, Number(existing.stone_weight))),
      diamond_weight: Math.max(0, num(payload.diamond_weight, Number(existing.diamond_weight))),
      making_charges: Math.max(0, num(payload.making_charges, Number(existing.making_charges))),
      making_type: str(payload.making_type, String(existing.making_type)) === "per_gram" ? "per_gram" : "fixed",
      wastage_pct: Math.max(0, num(payload.wastage_pct, Number(existing.wastage_pct))),
      diamond_rate: Math.max(0, num(payload.diamond_rate, Number(existing.diamond_rate))),
      stone_cost: Math.max(0, num(payload.stone_cost, Number(existing.stone_cost))),
      mrp: Math.max(0, num(payload.mrp, Number(existing.mrp ?? 0))),
      selling_price: Math.max(0, num(payload.selling_price, Number(existing.selling_price ?? 0))),
      purchase_price: Math.max(0, num(payload.purchase_price, Number(existing.purchase_price))),
      stock_qty: Math.max(0, Math.floor(num(payload.stock_qty, Number(existing.stock_qty)))),
      status: str(payload.status, String(existing.status)),
      date_added: str(payload.date_added, String(existing.date_added)),
      notes: str(payload.notes, String(existing.notes)),
    };
    if (!next.name.trim()) return bad("Product name is required.");
    if (!next.sku) return bad("Item code cannot be empty.");
    const clash = await db.get("SELECT id FROM products WHERE sku = ? AND id != ?", [next.sku, Number(id)]);
    if (clash) return bad(`Item code ${next.sku} is used by another product.`);

    const qtyDelta = next.stock_qty - Number(existing.stock_qty);
    await db.run(
      `UPDATE products SET sku=?, name=?, category=?, type=?, purity=?, images=?, gross_weight=?, net_gold_weight=?,
        stone_weight=?, diamond_weight=?, making_charges=?, making_type=?, wastage_pct=?, diamond_rate=?, stone_cost=?,
        mrp=?, selling_price=?, purchase_price=?, stock_qty=?, status=?, date_added=?, notes=? WHERE id=?`,
      [
        next.sku, next.name, next.category, next.type, next.purity, JSON.stringify(next.images), next.gross_weight,
        next.net_gold_weight, next.stone_weight, next.diamond_weight, next.making_charges, next.making_type,
        next.wastage_pct, next.diamond_rate, next.stone_cost, next.mrp, next.selling_price, next.purchase_price,
        next.stock_qty, next.stock_qty === 0 ? "Sold" : next.status, next.date_added, next.notes, Number(id),
      ]
    );

    if (qtyDelta !== 0) {
      await logMovement(db, {
        product_id: Number(id),
        sku: next.sku,
        name: next.name,
        type: qtyDelta > 0 ? "IN" : "ADJUST",
        qty: qtyDelta,
        reason: qtyDelta > 0 ? "Stock added manually" : "Stock reduced manually",
        ref: next.sku,
      });
    }
    const updated = mapProduct(
      (await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [Number(id)])) as Record<string, unknown>,
      rates
    );
    return ok({ product: updated });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not update the product.");
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const existing = await db.get("SELECT * FROM products WHERE id = ?", [Number(id)]);
  if (!existing) return bad("Product not found.", 404);
  await db.batch([
    { sql: "DELETE FROM stock_movements WHERE product_id = ?", params: [Number(id)] },
    { sql: "DELETE FROM products WHERE id = ?", params: [Number(id)] },
  ]);
  return ok({ deleted: true });
}
