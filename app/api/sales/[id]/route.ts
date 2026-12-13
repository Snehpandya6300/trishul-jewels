import { getDb, getSettingsRaw, movementStatement, type SqlStatement } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const sale = await db.get<Record<string, unknown>>("SELECT * FROM sales WHERE id = ?", [Number(id)]);
  if (!sale) return bad("Invoice not found.", 404);
  const items = await db.all("SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id", [Number(id)]);
  const customer = sale.customer_id
    ? await db.get("SELECT * FROM customers WHERE id = ?", [Number(sale.customer_id)])
    : null;
  return ok({ sale, items, customer, settings: await getSettingsRaw() });
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const db = getDb();
    const sale = await db.get<Record<string, unknown>>("SELECT * FROM sales WHERE id = ?", [Number(id)]);
    if (!sale) return bad("Invoice not found.", 404);
    const payload = await body<Record<string, unknown>>(req);
    const total = Number(sale.total);
    let paid = Math.max(0, Math.min(total, num(payload.paid_amount, Number(sale.paid_amount))));
    let status = str(payload.payment_status, String(sale.payment_status));
    if (status === "Paid") paid = total;
    if (!payload.payment_status) {
      status = paid >= total ? "Paid" : paid > 0 ? "Partial" : "Pending";
    }
    await db.run("UPDATE sales SET payment_status=?, paid_amount=?, payment_method=?, notes=? WHERE id=?", [
      status,
      paid,
      str(payload.payment_method, String(sale.payment_method)),
      str(payload.notes, String(sale.notes)),
      Number(id),
    ]);
    return ok({ updated: true, payment_status: status, paid_amount: paid });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not update the invoice.");
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const sale = await db.get<Record<string, unknown>>("SELECT * FROM sales WHERE id = ?", [Number(id)]);
  if (!sale) return bad("Invoice not found.", 404);
  const items = await db.all<Record<string, unknown>>("SELECT * FROM sale_items WHERE sale_id = ?", [Number(id)]);

  const statements: SqlStatement[] = [];
  for (const item of items) {
    if (!item.product_id) continue;
    const product = await db.get<{ stock_qty: number }>("SELECT stock_qty FROM products WHERE id = ?", [
      Number(item.product_id),
    ]);
    if (!product) continue;
    const restored = Number(product.stock_qty) + Number(item.qty);
    statements.push({
      sql: "UPDATE products SET stock_qty = ?, status='Available' WHERE id = ?",
      params: [restored, Number(item.product_id)],
    });
    statements.push(
      movementStatement({
        product_id: Number(item.product_id),
        sku: String(item.sku),
        name: String(item.name),
        type: "RETURN",
        qty: Number(item.qty),
        reason: `Invoice ${sale.invoice_no} cancelled`,
        ref: String(sale.invoice_no),
      })
    );
  }
  statements.push({ sql: "DELETE FROM sale_items WHERE sale_id = ?", params: [Number(id)] });
  statements.push({ sql: "DELETE FROM sales WHERE id = ?", params: [Number(id)] });
  try {
    await db.batch(statements);
    return ok({ deleted: true });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not delete the invoice.");
  }
}
