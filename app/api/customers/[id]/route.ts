import { getDb } from "@/lib/db";
import { bad, body, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const customer = await db.get<Record<string, unknown>>("SELECT * FROM customers WHERE id = ?", [Number(id)]);
  if (!customer) return bad("Customer not found.", 404);
  const sales = await db.all(
    `SELECT s.*, (SELECT COUNT(*) FROM sale_items i WHERE i.sale_id = s.id) AS item_count,
      (SELECT COALESCE(SUM(profit),0) FROM sale_items i WHERE i.sale_id = s.id) AS profit
     FROM sales s WHERE s.customer_id = ? ORDER BY s.date DESC`,
    [Number(id)]
  );
  const items = await db.all(
    `SELECT i.*, s.invoice_no, s.date FROM sale_items i JOIN sales s ON s.id = i.sale_id
     WHERE s.customer_id = ? ORDER BY s.date DESC LIMIT 40`,
    [Number(id)]
  );
  return ok({ customer, sales, items });
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const db = getDb();
    const existing = await db.get<Record<string, unknown>>("SELECT * FROM customers WHERE id = ?", [Number(id)]);
    if (!existing) return bad("Customer not found.", 404);
    const payload = await body<Record<string, unknown>>(req);
    const name = str(payload.name, String(existing.name)).trim();
    if (!name) return bad("Customer name is required.");
    await db.run("UPDATE customers SET name=?, phone=?, email=?, address=?, notes=? WHERE id=?", [
      name,
      str(payload.phone, String(existing.phone)),
      str(payload.email, String(existing.email)),
      str(payload.address, String(existing.address)),
      str(payload.notes, String(existing.notes)),
      Number(id),
    ]);
    return ok({ updated: true });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not update the customer.");
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const sales = (await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM sales WHERE customer_id = ?", [Number(id)])) ?? {
    c: 0,
  };
  if (Number(sales.c) > 0) return bad("This customer has linked invoices and cannot be deleted.", 409);
  await db.run("DELETE FROM customers WHERE id = ?", [Number(id)]);
  return ok({ deleted: true });
}
