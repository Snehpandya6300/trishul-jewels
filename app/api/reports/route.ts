import { getDb, latestRates, mapProduct } from "@/lib/db";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const db = getDb();
  const url = new URL(req.url);
  const todayStr = new Date().toISOString().slice(0, 10);
  const from = url.searchParams.get("from") || `${new Date().getFullYear()}-01-01`;
  const to = url.searchParams.get("to") || todayStr;
  const rates = await latestRates();

  const summaryRow = await db.get(`SELECT COUNT(*) AS invoices, COALESCE(SUM(subtotal),0) AS gross, COALESCE(SUM(discount),0) AS discount,
              COALESCE(SUM(gst_amount),0) AS gst, COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(paid_amount),0) AS paid
       FROM sales WHERE date BETWEEN ? AND ?`, [from, to]) as Record<string, number>;
  const itemRow = await db.get(`SELECT COALESCE(SUM(i.qty),0) AS units, COALESCE(SUM(i.purchase_cost*i.qty),0) AS cogs,
              COALESCE(SUM(i.profit),0) AS profit, COALESCE(SUM(i.gold_weight*i.qty),0) AS gold_sold
       FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.date BETWEEN ? AND ?`, [from, to]) as Record<string, number>;
  const expenseRow = await db.get("SELECT COALESCE(SUM(amount),0) AS total FROM expenses WHERE date BETWEEN ? AND ?", [from, to]) as { total: number };

  const revenue = Number(summaryRow.revenue ?? 0);
  const profit = Number(itemRow.profit ?? 0);
  const expenses = Number(expenseRow.total ?? 0);

  const daily = await db.all(`SELECT s.date, COALESCE(SUM(s.total),0) AS revenue, COUNT(*) AS invoices
       FROM sales s WHERE s.date BETWEEN ? AND ? GROUP BY s.date ORDER BY s.date`, [from, to]) as Record<string, number>[];
  const dailyProfit = await db.all(`SELECT s.date, COALESCE(SUM(i.profit),0) AS profit FROM sale_items i JOIN sales s ON s.id = i.sale_id
       WHERE s.date BETWEEN ? AND ? GROUP BY s.date`, [from, to]) as Record<string, number>[];
  const dailyRows = daily.map((d) => ({
    date: d.date,
    revenue: Math.round(Number(d.revenue)),
    invoices: Number(d.invoices),
    profit: Math.round(Number(dailyProfit.find((p) => p.date === d.date)?.profit ?? 0)),
  }));

  const monthly = await db.all(`SELECT substr(s.date,1,7) AS ym, COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.gst_amount),0) AS gst,
              COUNT(*) AS invoices FROM sales s WHERE s.date BETWEEN ? AND ? GROUP BY ym ORDER BY ym`, [from, to]) as Record<string, number>[];
  const monthlyProfit = await db.all(`SELECT substr(s.date,1,7) AS ym, COALESCE(SUM(i.profit),0) AS profit, COALESCE(SUM(i.purchase_cost*i.qty),0) AS cogs
       FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.date BETWEEN ? AND ? GROUP BY ym`, [from, to]) as Record<string, number>[];

  const byCategory = await db.all(`SELECT i.category, COALESCE(SUM(i.qty),0) AS qty, COALESCE(SUM(i.selling_price*i.qty - i.discount),0) AS revenue,
              COALESCE(SUM(i.profit),0) AS profit, COALESCE(SUM(i.gold_weight*i.qty),0) AS gold
       FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.date BETWEEN ? AND ?
       GROUP BY i.category ORDER BY revenue DESC`, [from, to]);

  const byProduct = await db.all(`SELECT i.name, i.sku, i.category, COALESCE(SUM(i.qty),0) AS qty,
              COALESCE(SUM(i.selling_price*i.qty - i.discount),0) AS revenue, COALESCE(SUM(i.profit),0) AS profit,
              COALESCE(SUM(i.purchase_cost*i.qty),0) AS cost
       FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.date BETWEEN ? AND ?
       GROUP BY i.sku ORDER BY revenue DESC`, [from, to]);

  const byPayment = await db.all(`SELECT payment_method AS method, COALESCE(SUM(total),0) AS amount, COUNT(*) AS count
       FROM sales WHERE date BETWEEN ? AND ? GROUP BY payment_method ORDER BY amount DESC`, [from, to]);

  const tax = await db.all(`SELECT substr(date,1,7) AS ym, COALESCE(SUM(subtotal-discount),0) AS taxable, COALESCE(SUM(gst_amount),0) AS gst,
              COUNT(*) AS invoices FROM sales WHERE date BETWEEN ? AND ? GROUP BY ym ORDER BY ym`, [from, to]);

  const rawProducts = await db.all("SELECT * FROM products ORDER BY category, name", []) as Record<string, unknown>[];
  const products = rawProducts.map((p) => mapProduct(p, rates));
  const stock = products
    .filter((p) => p.stock_qty > 0)
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      purity: p.purity,
      qty: p.stock_qty,
      gold: Math.round(p.net_gold_weight * p.stock_qty * 100) / 100,
      diamond: Math.round(p.diamond_weight * p.stock_qty * 100) / 100,
      market_value: Math.round((p.market_value ?? 0) * p.stock_qty),
      cost: Math.round(p.purchase_price * p.stock_qty),
      date_added: p.date_added,
      status: p.status,
    }));

  const soldSkus = new Set(byProduct.map((p) => String((p as Record<string, unknown>).sku)));
  const unsold = products
    .filter((p) => p.stock_qty > 0 && !soldSkus.has(p.sku))
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      qty: p.stock_qty,
      cost: Math.round(p.purchase_price * p.stock_qty),
      date_added: p.date_added,
      days_held: Math.max(0, Math.round((Date.now() - new Date(p.date_added).getTime()) / 86400000)),
    }))
    .sort((a, b) => b.days_held - a.days_held);

  const goldWeight = await db.all(`SELECT category, COALESCE(SUM(net_gold_weight*stock_qty),0) AS gold, COALESCE(SUM(diamond_weight*stock_qty),0) AS diamond,
        COALESCE(SUM(stone_weight*stock_qty),0) AS stone, COALESCE(SUM(stock_qty),0) AS items
       FROM products WHERE stock_qty > 0 GROUP BY category ORDER BY gold DESC`, []);

  const purchases = await db.all(`SELECT sku, name, category, purity, stock_qty, purchase_price, date_added FROM products ORDER BY date_added DESC LIMIT 60`, []);

  const investments = await db.all("SELECT type, COALESCE(SUM(amount),0) AS invested, COALESCE(SUM(quantity*current_rate),0) AS value FROM investments GROUP BY type", []);

  const customers = await db.all(`SELECT s.customer_name AS name, COUNT(*) AS invoices, COALESCE(SUM(s.total),0) AS revenue
       FROM sales s WHERE s.date BETWEEN ? AND ? GROUP BY s.customer_name ORDER BY revenue DESC LIMIT 8`, [from, to]);

  return ok({
    range: { from, to },
    summary: {
      invoices: Number(summaryRow.invoices ?? 0),
      gross: Math.round(Number(summaryRow.gross ?? 0)),
      discount: Math.round(Number(summaryRow.discount ?? 0)),
      gst: Math.round(Number(summaryRow.gst ?? 0)),
      revenue: Math.round(revenue),
      paid: Math.round(Number(summaryRow.paid ?? 0)),
      pending: Math.round(revenue - Number(summaryRow.paid ?? 0)),
      cogs: Math.round(Number(itemRow.cogs ?? 0)),
      profit: Math.round(profit),
      marginPct: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0,
      expenses: Math.round(expenses),
      netProfit: Math.round(profit - expenses),
      units: Number(itemRow.units ?? 0),
      goldSold: Math.round(Number(itemRow.gold_sold ?? 0) * 100) / 100,
      avgInvoice: Number(summaryRow.invoices ?? 0) > 0 ? Math.round(revenue / Number(summaryRow.invoices)) : 0,
      stockValue: Math.round(products.reduce((s, p) => s + (p.market_value ?? 0) * p.stock_qty, 0)),
      stockCost: Math.round(products.reduce((s, p) => s + p.purchase_price * p.stock_qty, 0)),
      stockGold: Math.round(products.reduce((s, p) => s + p.net_gold_weight * p.stock_qty, 0) * 100) / 100,
      stockDiamond: Math.round(products.reduce((s, p) => s + p.diamond_weight * p.stock_qty, 0) * 100) / 100,
    },
    daily: dailyRows,
    monthly: monthly.map((m) => {
      const p = monthlyProfit.find((x) => x.ym === m.ym);
      return {
        month: new Date(`${m.ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
        revenue: Math.round(Number(m.revenue)),
        gst: Math.round(Number(m.gst)),
        invoices: Number(m.invoices),
        profit: Math.round(Number(p?.profit ?? 0)),
        cogs: Math.round(Number(p?.cogs ?? 0)),
      };
    }),
    byCategory,
    byProduct: byProduct.map((p) => {
      const row = p as Record<string, unknown>;
      return {
        name: row.name,
        sku: row.sku,
        category: row.category,
        qty: Number(row.qty),
        revenue: Math.round(Number(row.revenue)),
        profit: Math.round(Number(row.profit)),
        cost: Math.round(Number(row.cost)),
        margin: Number(row.revenue) > 0 ? Math.round((Number(row.profit) / Number(row.revenue)) * 1000) / 10 : 0,
      };
    }),
    byPayment,
    tax,
    stock,
    unsold,
    purchases,
    goldWeight,
    investments,
    customers,
    latestRates: rates,
  });
}
