import { getDb } from "@/lib/db";
import { bad, ok } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const db = getDb();
  const row = await db.get("SELECT date FROM gold_rates WHERE id = ?", [Number(id)]);
  if (!row) return bad("Rate entry not found.", 404);
  await db.run("DELETE FROM gold_rates WHERE id = ?", [Number(id)]);
  return ok({ deleted: true });
}
