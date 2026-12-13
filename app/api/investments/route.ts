import { getDb } from "@/lib/db";
import { bad, body, num, ok, requireField, str } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  type InvestmentRow = Record<string, unknown> & {
    amount: number;
    type: string;
    date: string;
    current_value: number;
    pnl: number;
    pnl_pct: number;
  };
  const rows = (await db.all("SELECT * FROM investments ORDER BY date DESC, id DESC")).map((r) => {
    const amount = Number(r.amount);
    const value = Number(r.quantity) * Number(r.current_rate);
    return {
      ...r,
      current_value: Math.round(value),
      pnl: Math.round(value - amount),
      pnl_pct: amount > 0 ? Math.round(((value - amount) / amount) * 1000) / 10 : 0,
    };
  }) as InvestmentRow[];

  const invested = rows.reduce((s, r) => s + Number(r.amount), 0);
  const currentValue = rows.reduce((s, r) => s + Number(r.current_value), 0);
  const unrealized = currentValue - invested;

  const saleProfit = await db.get<{ p: number }>("SELECT COALESCE(SUM(profit),0) AS p FROM sale_items");

  const byType = new Map<string, { type: string; invested: number; value: number }>();
  for (const r of rows) {
    const entry = byType.get(String(r.type)) ?? { type: String(r.type), invested: 0, value: 0 };
    entry.invested += Number(r.amount);
    entry.value += Number(r.current_value);
    byType.set(String(r.type), entry);
  }

  const months = new Map<string, { month: string; invested: number; value: number }>();
  const sorted = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const r of sorted) {
    const key = String(r.date).slice(0, 7);
    const entry = months.get(key) ?? { month: key, invested: 0, value: 0 };
    entry.invested += Number(r.amount);
    entry.value += Number(r.current_value);
    months.set(key, entry);
  }
  let runningInvested = 0;
  let runningValue = 0;
  const growth = [...months.values()].map((m) => {
    runningInvested += m.invested;
    runningValue += m.value;
    return {
      month: new Date(`${m.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      invested: Math.round(runningInvested),
      value: Math.round(runningValue),
    };
  });

  return ok({
    investments: rows,
    summary: {
      invested: Math.round(invested),
      currentValue: Math.round(currentValue),
      unrealized: Math.round(unrealized),
      unrealizedPct: invested > 0 ? Math.round((unrealized / invested) * 1000) / 10 : 0,
      realized: Math.round(Number(saleProfit?.p ?? 0)),
      count: rows.length,
    },
    byType: [...byType.values()].sort((a, b) => b.invested - a.invested),
    growth,
  });
}

export async function POST(req: Request) {
  try {
    const payload = await body<Record<string, unknown>>(req);
    const type = str(payload.type);
    requireField(type, "Select an investment type.");
    const quantity = Math.max(0, num(payload.quantity, 1));
    const purchaseRate = Math.max(0, num(payload.purchase_rate));
    const amount = Math.max(0, num(payload.amount, quantity * purchaseRate));
    if (amount <= 0) return bad("Investment amount must be greater than zero.");
    const db = getDb();
    const nextIdx = (await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM investments"))?.c ?? 0;
    const code = str(payload.code).trim() || `INV-${2001 + Number(nextIdx)}`;
    const res = await db.run(
      `INSERT INTO investments (code, type, date, quantity, unit, purchase_rate, amount, current_rate, notes, attachment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        type,
        str(payload.date, new Date().toISOString().slice(0, 10)),
        quantity,
        str(payload.unit, "g"),
        purchaseRate,
        amount,
        Math.max(0, num(payload.current_rate, purchaseRate)),
        str(payload.notes),
        str(payload.attachment),
      ]
    );
    return ok({ id: Number(res.lastInsertRowid), code }, 201);
  } catch (error) {
    return bad(error instanceof Error ? error.message : "Could not save the investment.");
  }
}
