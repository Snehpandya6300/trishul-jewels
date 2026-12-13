import { getDb } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const rows = await db.all("SELECT * FROM expenses ORDER BY date DESC, id DESC");
  const total = (await db.get<{ t: number }>("SELECT COALESCE(SUM(amount),0) AS t FROM expenses"))?.t ?? 0;
  const byCategory = await db.all(
    "SELECT category, COALESCE(SUM(amount),0) AS amount FROM expenses GROUP BY category ORDER BY amount DESC"
  );
  return ok({ expenses: rows, total, byCategory });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const amount = num(payload.amount);
    if (amount <= 0) return bad("Expense amount must be greater than zero.");
    const db = getDb();
    const res = await db.run("INSERT INTO expenses (date, category, description, amount) VALUES (?, ?, ?, ?)", [
      str(payload.date, new Date().toISOString().slice(0, 10)),
      str(payload.category, "Operations"),
      str(payload.description),
      amount,
    ]);
    return ok({ id: Number(res.lastInsertRowid) }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not add the expense.");
  }
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));
  if (!id) return bad("Expense id is required.");
  const db = getDb();
  await db.run("DELETE FROM expenses WHERE id = ?", [id]);
  return ok({ deleted: true });
}
