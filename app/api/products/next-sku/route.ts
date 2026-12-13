import { nextSku } from "@/lib/db";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const category = url.searchParams.get("category") ?? "Rings";
  const purity = url.searchParams.get("purity") ?? "925 Silver";
  return ok({ sku: await nextSku(category, purity) });
}
