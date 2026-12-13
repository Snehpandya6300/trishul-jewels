import { getDb, latestRates } from "@/lib/db";
import { bad, body, num, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const url = new URL(req.url);
  const limit = Math.min(365, Math.max(7, Number(url.searchParams.get("limit") ?? 90)));
  const rows = await db.all("SELECT * FROM gold_rates ORDER BY date DESC LIMIT ?", [limit]);
  const trend = (
    await db.all<Record<string, number>>("SELECT * FROM gold_rates ORDER BY date DESC LIMIT 60")
  ).reverse();
  return ok({ rates: rows, latest: await latestRates(), trend });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const date = String(payload.date ?? new Date().toISOString().slice(0, 10));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad("Please provide a valid rate date.");
    const db = getDb();
    const prev = await db.get<Record<string, number>>(
      "SELECT * FROM gold_rates ORDER BY date DESC, id DESC LIMIT 1"
    );
    const values = {
      rate24: num(payload.rate24) || Number(prev?.rate24 ?? 0),
      rate22: num(payload.rate22) || Number(prev?.rate22 ?? 0),
      rate18: num(payload.rate18) || Number(prev?.rate18 ?? 0),
      silver: num(payload.silver),
      diamond: num(payload.diamond) || Number(prev?.diamond ?? 0),
    };
    // Silver is the metal this business sells, so it is the only required rate.
    if (values.silver <= 0) {
      return bad("The 925 silver rate per gram must be greater than zero.");
    }
    if (values.rate24 > 0 && (values.rate22 > values.rate24 || values.rate18 > values.rate22)) {
      return bad("Gold rates must descend: 24K ≥ 22K ≥ 18K.");
    }
    await db.run(
      `INSERT INTO gold_rates (date, rate24, rate22, rate18, silver, diamond, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET rate24=excluded.rate24, rate22=excluded.rate22, rate18=excluded.rate18,
         silver=excluded.silver, diamond=excluded.diamond`,
      [date, values.rate24, values.rate22, values.rate18, values.silver, values.diamond, new Date().toISOString()]
    );
    return ok({ saved: true, date, latest: await latestRates() }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not save board rates.");
  }
}
