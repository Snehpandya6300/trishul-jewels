import { getDb } from "@/lib/db";
import { bad, body, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").toLowerCase().trim();
  const rows = await db.all(
    `SELECT c.*,
      (SELECT COUNT(*) FROM sales s WHERE s.customer_id = c.id) AS purchase_count,
      (SELECT COALESCE(SUM(s.total),0) FROM sales s WHERE s.customer_id = c.id) AS total_purchase,
      (SELECT COALESCE(SUM(CASE WHEN s.payment_status != 'Paid' THEN s.total - s.paid_amount ELSE 0 END),0)
         FROM sales s WHERE s.customer_id = c.id) AS outstanding
     FROM customers c ORDER BY c.name ASC`
  );
  const filtered = q
    ? rows.filter(
        (c) =>
          String(c.name).toLowerCase().includes(q) ||
          String(c.phone).toLowerCase().includes(q) ||
          String(c.email).toLowerCase().includes(q) ||
          String(c.code).toLowerCase().includes(q)
      )
    : rows;
  return ok({
    customers: filtered,
    summary: {
      total: rows.length,
      totalPurchase: rows.reduce((s, c) => s + Number(c.total_purchase), 0),
      outstanding: rows.reduce((s, c) => s + Number(c.outstanding), 0),
      repeat: rows.filter((c) => Number(c.purchase_count) > 1).length,
    },
  });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const name = str(payload.name).trim();
    if (!name) return bad("Customer name is required.");
    const phone = str(payload.phone).trim();
    if (phone && phone.replace(/\D/g, "").length < 10) return bad("Please enter a valid 10-digit phone number.");
    const db = getDb();
    const nextIdx = (await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM customers"))?.c ?? 0;
    const code = str(payload.code).trim() || `CUS-${1001 + Number(nextIdx)}`;
    const res = await db.run(
      "INSERT INTO customers (code, name, phone, email, address, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [code, name, phone, str(payload.email), str(payload.address), str(payload.notes), new Date().toISOString().slice(0, 10)]
    );
    return ok({ id: Number(res.lastInsertRowid), code }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not save the customer.");
  }
}
