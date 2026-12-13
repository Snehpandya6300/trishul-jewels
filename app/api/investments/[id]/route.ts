import { getDb } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const db = getDb();
    const existing = await db.get<Record<string, unknown>>("SELECT * FROM investments WHERE id = ?", [Number(id)]);
    if (!existing) return bad("Investment not found.", 404);
    const payload = await body<Record<string, unknown>>(req);
    await db.run(
      `UPDATE investments SET type=?, date=?, quantity=?, unit=?, purchase_rate=?, amount=?, current_rate=?, notes=?, attachment=? WHERE id=?`,
      [
        str(payload.type, String(existing.type)),
        str(payload.date, String(existing.date)),
        Math.max(0, num(payload.quantity, Number(existing.quantity))),
        str(payload.unit, String(existing.unit)),
        Math.max(0, num(payload.purchase_rate, Number(existing.purchase_rate))),
        Math.max(0, num(payload.amount, Number(existing.amount))),
        Math.max(0, num(payload.current_rate, Number(existing.current_rate))),
        str(payload.notes, String(existing.notes)),
        str(payload.attachment, String(existing.attachment)),
        Number(id),
      ]
    );
    return ok({ updated: true });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not update the investment.");
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const existing = await db.get("SELECT 1 FROM investments WHERE id = ?", [Number(id)]);
  if (!existing) return bad("Investment not found.", 404);
  await db.run("DELETE FROM investments WHERE id = ?", [Number(id)]);
  return ok({ deleted: true });
}
