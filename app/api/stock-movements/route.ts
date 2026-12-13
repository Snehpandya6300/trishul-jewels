import { getDb } from "@/lib/db";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const url = new URL(req.url);
  const productId = url.searchParams.get("product_id");
  const rows = productId
    ? await db.all("SELECT * FROM stock_movements WHERE product_id = ? ORDER BY date DESC, id DESC LIMIT 100", [Number(productId)])
    : await db.all("SELECT * FROM stock_movements ORDER BY date DESC, id DESC LIMIT 120");
  return ok({ movements: rows });
}
