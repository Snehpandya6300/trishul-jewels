import { getDb, getSettingsRaw } from "@/lib/db";
import { bad, body, num, ok, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({ settings: await getSettingsRaw() });
}

export async function PUT(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const current = await getSettingsRaw();
    const allowed = [
      "businessName", "tagline", "ownerName", "phone", "email", "address", "gstin", "currency",
      "invoicePrefix", "invoiceTerms", "invoiceNotes", "makingChargeMode", "rolePermissions", "logoText", "purityRates", "team",
    ];
    const next: Record<string, unknown> = { ...current };
    for (const key of allowed) {
      if (payload[key] !== undefined) next[key] = payload[key];
    }
    next.gstPct = Math.max(0, Math.min(28, num(payload.gstPct, Number(current.gstPct ?? 3))));
    next.defaultMakingPct = Math.max(0, num(payload.defaultMakingPct, Number(current.defaultMakingPct ?? 12)));
    next.defaultWastagePct = Math.max(0, num(payload.defaultWastagePct, Number(current.defaultWastagePct ?? 6)));
    next.lowStockThreshold = Math.max(0, Math.floor(num(payload.lowStockThreshold, Number(current.lowStockThreshold ?? 2))));
    if (str(next.businessName).trim() === "") return bad("Business name cannot be empty.");
    if (str(next.invoicePrefix).trim() === "") next.invoicePrefix = "INV";

    const db = getDb();
    await db.run("INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)", [JSON.stringify(next)]);
    return ok({ settings: next, saved: true });
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not save settings.");
  }
}
