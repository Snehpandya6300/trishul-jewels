import { getDb } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";
import { createSale, type NewSaleItem } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const status = url.searchParams.get("status") ?? "";

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (from) {
    where.push("s.date >= ?");
    params.push(from);
  }
  if (to) {
    where.push("s.date <= ?");
    params.push(to);
  }
  if (status) {
    where.push("s.payment_status = ?");
    params.push(status);
  }
  if (q) {
    where.push("(LOWER(s.invoice_no) LIKE ? OR LOWER(s.customer_name) LIKE ? OR LOWER(s.contact) LIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await db.all(
    `SELECT s.*,
      (SELECT COALESCE(SUM(profit),0) FROM sale_items i WHERE i.sale_id = s.id) AS profit,
      (SELECT COUNT(*) FROM sale_items i WHERE i.sale_id = s.id) AS item_count,
      (SELECT COALESCE(SUM(qty),0) FROM sale_items i WHERE i.sale_id = s.id) AS total_qty
     FROM sales s ${clause} ORDER BY s.date DESC, s.id DESC`,
    params
  );

  const summary = rows.reduce<{ revenue: number; invoices: number; pending: number; profit: number; gst: number }>(
    (acc, r) => {
      acc.revenue += Number(r.total);
      acc.invoices += 1;
      acc.pending += Number(r.total) - Number(r.paid_amount);
      acc.profit += Number(r.profit);
      acc.gst += Number(r.gst_amount);
      return acc;
    },
    { revenue: 0, invoices: 0, pending: 0, profit: 0, gst: 0 }
  );

  return ok({ sales: rows, summary });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const db = getDb();
    const items = Array.isArray(payload.items) ? (payload.items as NewSaleItem[]) : [];
    if (!items.length) return bad("Add at least one jewellery item to the invoice.");
    let customerName = str(payload.customer_name).trim();
    let customerId = payload.customer_id ? Number(payload.customer_id) : null;
    const contact = str(payload.contact).trim();

    if (customerId) {
      const existing = await db.get<{ id: number; name: string }>("SELECT id, name FROM customers WHERE id = ?", [
        customerId,
      ]);
      if (!existing) return bad("The selected customer no longer exists.");
      customerName = customerName || existing.name;
    } else if (customerName) {
      const match = await db.get<{ id: number; name: string }>(
        "SELECT id, name FROM customers WHERE LOWER(name) = LOWER(?) OR (phone != '' AND phone = ?)",
        [customerName, contact]
      );
      if (match) {
        customerId = match.id;
        customerName = match.name;
      } else {
        const count = (await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM customers"))?.c ?? 0;
        const res = await db.run(
          "INSERT INTO customers (code, name, phone, email, address, notes, created_at) VALUES (?, ?, ?, '', '', '', ?)",
          [`CUS-${1001 + Number(count)}`, customerName, contact, new Date().toISOString().slice(0, 10)]
        );
        customerId = Number(res.lastInsertRowid);
      }
    } else {
      return bad("Customer name is required for the invoice.");
    }

    const sale = await createSale(db, {
      date: str(payload.date, new Date().toISOString().slice(0, 10)),
      customer_id: customerId,
      customer_name: customerName,
      contact,
      payment_method: str(payload.payment_method, "Cash"),
      payment_status: str(payload.payment_status, "Paid"),
      paid_amount: num(payload.paid_amount),
      discount: num(payload.discount),
      gst_pct: num(payload.gst_pct, 3),
      notes: str(payload.notes),
      items: items.map((i) => ({
        product_id: i.product_id ? Number(i.product_id) : null,
        sku: i.sku,
        name: i.name,
        category: i.category,
        image: i.image,
        gold_weight: num(i.gold_weight),
        purity: i.purity,
        qty: Math.max(1, Math.floor(Number(i.qty) || 1)),
        selling_price: num(i.selling_price),
        discount: num(i.discount),
      })),
    });
    return ok({ sale }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not record the sale.");
  }
}
