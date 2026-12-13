import { DEFAULT_SETTINGS, getDb } from "@/lib/db";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Clears every business record so the app starts from a blank dashboard. */
export async function POST() {
  const db = getDb();
  await db.batch(
    ["sale_items", "sales", "stock_movements", "products", "gold_rates", "investments", "customers", "expenses"].map(
      (table) => ({ sql: `DELETE FROM ${table}` })
    )
  );
  try {
    await db.run("DELETE FROM sqlite_sequence");
  } catch {
    /* sqlite_sequence only exists once an AUTOINCREMENT table has rows */
  }
  await db.run("INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)", [JSON.stringify(DEFAULT_SETTINGS)]);
  return ok({ reset: true, cleared: true });
}
