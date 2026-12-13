import { nextSku, logMovement, type SqlStatement } from "@/lib/db";
import { bad, body, ok } from "@/lib/api";
import { getDb, latestRates } from "@/lib/db";

type Row = Record<string, unknown>;

const fieldMap: Record<string, string> = {
  name: "name",
  "product name": "name",
  sku: "sku",
  "item code": "sku",
  category: "category",
  type: "type",
  "jewellery type": "type",
  purity: "purity",
  "gold purity": "purity",
  "gross weight": "gross_weight",
  gross_weight: "gross_weight",
  "net gold weight": "net_gold_weight",
  "net metal weight": "net_gold_weight",
  "metal purity": "purity",
  net_gold_weight: "net_gold_weight",
  "stone weight": "stone_weight",
  stone_weight: "stone_weight",
  "diamond weight": "diamond_weight",
  diamond_weight: "diamond_weight",
  "making charges": "making_charges",
  making_charges: "making_charges",
  "wastage %": "wastage_pct",
  wastage_pct: "wastage_pct",
  "purchase price": "purchase_price",
  purchase_price: "purchase_price",
  mrp: "mrp",
  "selling price": "selling_price",
  selling_price: "selling_price",
  price: "selling_price",
  "stock qty": "stock_qty",
  stock_qty: "stock_qty",
  quantity: "stock_qty",
  notes: "notes",
  "stone cost": "stone_cost",
  stone_cost: "stone_cost",
  "diamond rate": "diamond_rate",
  diamond_rate: "diamond_rate",
};

export async function POST(req: Request) {
  try {
    const payload = await body<{ rows?: Row[] }>(req);
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    if (!rows.length) return bad("No rows found in the imported file.");
    const db = getDb();
    const rates = await latestRates();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const statements: SqlStatement[] = [];
    const idRow = await db.get<{ m: number }>("SELECT COALESCE(MAX(id),0) AS m FROM products");
    let nextProductId = Number(idRow?.m ?? 0);
    const usedSkus = new Set<string>();

    for (const raw of rows) {
      const record: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(raw)) {
        const mapped = fieldMap[String(key).trim().toLowerCase()];
        if (mapped) record[mapped] = value;
      }
      const name = String(record.name ?? "").trim();
      const category = String(record.category ?? "").trim();
      if (!name || !category) {
        skipped += 1;
        continue;
      }
      const purity = String(record.purity ?? "925 Silver").trim();
      const values = {
        gross: Number(record.gross_weight) || Number(record.net_gold_weight) || 0,
        net: Number(record.net_gold_weight) || 0,
        stoneWt: Number(record.stone_weight) || 0,
        diamond: Number(record.diamond_weight) || 0,
        making: Number(record.making_charges) || 0,
        wastage: Number(record.wastage_pct) || 0,
        purchase: Number(record.purchase_price) || 0,
        mrp: Number(record.mrp) || Number(record.selling_price) || 0,
        selling: Number(record.selling_price) || Number(record.mrp) || 0,
        stock: Math.max(0, Math.floor(Number(record.stock_qty ?? 1))),
        stoneCost: Number(record.stone_cost) || 0,
        diamondRate: Number(record.diamond_rate) || rates.diamond,
        notes: String(record.notes ?? ""),
        type: String(record.type ?? "Modern"),
      };
      let sku = String(record.sku ?? "").trim();
      const existing = sku
        ? await db.get<{ id: number }>("SELECT id FROM products WHERE sku = ?", [sku])
        : undefined;
      const selling = values.selling || Math.round((values.purchase * 1.6) / 10) * 10;
      const mrp = values.mrp || selling;
      if (existing) {
        statements.push({
          sql: `UPDATE products SET name=?, category=?, type=?, purity=?, gross_weight=?, net_gold_weight=?, stone_weight=?, diamond_weight=?,
            making_charges=?, wastage_pct=?, stone_cost=?, diamond_rate=?, mrp=?, selling_price=?, purchase_price=?, stock_qty=?, notes=? WHERE id=?`,
          params: [
            name, category, values.type, purity, values.gross, values.net, values.stoneWt, values.diamond, values.making,
            values.wastage, values.stoneCost, values.diamondRate, mrp, selling, values.purchase, values.stock, values.notes,
            existing.id,
          ],
        });
        updated += 1;
      } else {
        if (!sku || usedSkus.has(sku) || (await db.get("SELECT 1 FROM products WHERE sku = ?", [sku]))) {
          // Rows are written after this loop, so COUNT(*) cannot see earlier
          // rows of the same file — step the number forward by hand.
          const base = await nextSku(category, purity);
          const cut = base.lastIndexOf("-");
          const head = base.slice(0, cut);
          const start = Number(base.slice(cut + 1)) || 1;
          let bump = 0;
          sku = base;
          while (usedSkus.has(sku) || (await db.get("SELECT 1 FROM products WHERE sku = ?", [sku]))) {
            bump += 1;
            sku = `${head}-${start + bump}`;
          }
          usedSkus.add(sku);
        }
        nextProductId += 1;
        const newId = nextProductId;
        statements.push({
          sql: `INSERT INTO products (id, sku, name, category, type, purity, images, gross_weight, net_gold_weight, stone_weight, diamond_weight,
              making_charges, making_type, wastage_pct, diamond_rate, stone_cost, mrp, selling_price, purchase_price, stock_qty, status, date_added, notes)
             VALUES (?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, 'fixed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            newId, sku, name, category, values.type, purity, values.gross, values.net, values.stoneWt, values.diamond, values.making,
            values.wastage, values.diamondRate, values.stoneCost, mrp, selling, values.purchase, values.stock,
            values.stock === 0 ? "Sold" : "Available", new Date().toISOString().slice(0, 10), values.notes,
          ],
        });
        if (values.stock > 0) {
          statements.push({
            sql: "INSERT INTO stock_movements (product_id, sku, name, type, qty, reason, ref, date) VALUES (?, ?, ?, 'IN', ?, ?, ?, ?)",
            params: [
              newId, sku, name, values.stock, "Bulk import", sku, new Date().toISOString().slice(0, 10),
            ],
          });
        }
        created += 1;
      }
    }
    if (statements.length) await db.batch(statements);
    return ok({ created, updated, skipped, total: rows.length });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Import failed.");
  }
}
