import { getDb, latestRates, mapProduct, getSettingsRaw } from "@/lib/db";
import { ok } from "@/lib/api";
import type { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const rates = await latestRates();
  const settings = (await getSettingsRaw()) as { lowStockThreshold?: number };
  const lowStockThreshold = Number(settings.lowStockThreshold ?? 2);

  const rawProducts = await db.all("SELECT * FROM products ORDER BY date_added DESC", []) as Record<string, unknown>[];
  const products = rawProducts.map((r) => mapProduct(r, rates));
  const inStock = products.filter((p) => p.stock_qty > 0);

  const stockValue = inStock.reduce((s, p) => s + (p.market_value ?? 0) * p.stock_qty, 0);
  const stockSellingValue = inStock.reduce((s, p) => s + (p.selling_price ?? 0) * p.stock_qty, 0);
  const inventoryCost = products.reduce((s, p) => s + p.purchase_price * p.stock_qty, 0);
  const totalItems = products.reduce((s, p) => s + p.stock_qty, 0);
  const goldWeight = inStock.reduce((s, p) => s + p.net_gold_weight * p.stock_qty, 0);
  const diamondWeight = inStock.reduce((s, p) => s + p.diamond_weight * p.stock_qty, 0);
  const stoneWeight = inStock.reduce((s, p) => s + p.stone_weight * p.stock_qty, 0);

  const salesAgg = await db.get(`SELECT COUNT(*) AS invoices, COALESCE(SUM(total),0) AS revenue, COALESCE(SUM(gst_amount),0) AS gst,
              COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(total - paid_amount),0) AS pending,
              COALESCE(SUM(discount),0) AS discount, COALESCE(SUM(subtotal),0) AS subtotal
       FROM sales`, []) as Record<string, number>;
  const profitAgg = await db.get("SELECT COALESCE(SUM(profit),0) AS profit FROM sale_items", []) as { profit: number };
  const costAgg = await db.get("SELECT COALESCE(SUM(purchase_cost*qty),0) AS cost FROM sale_items", []) as { cost: number };

  const investAgg = await db.get(`SELECT COALESCE(SUM(amount),0) AS invested, COALESCE(SUM(quantity*current_rate),0) AS current_value,
              COUNT(*) AS count FROM investments`, []) as Record<string, number>;

  const customerCount = (await db.get("SELECT COUNT(*) AS c FROM customers", []) as { c: number }).c;
  const expenseAgg = await db.get("SELECT COALESCE(SUM(amount),0) AS total FROM expenses", []) as { total: number };

  const months = lastMonths(6);
  const monthlyRows = await db.all(`SELECT substr(s.date,1,7) AS ym, COALESCE(SUM(s.total),0) AS revenue, COALESCE(SUM(s.subtotal-s.discount),0) AS net,
              COALESCE(SUM(s.gst_amount),0) AS gst, COUNT(*) AS invoices
       FROM sales s WHERE s.date >= ? GROUP BY ym ORDER BY ym`, [`${months[0]}-01`]) as { ym: string; revenue: number; net: number; gst: number; invoices: number }[];
  const monthlyProfitRows = await db.all(`SELECT substr(s.date,1,7) AS ym, COALESCE(SUM(i.profit),0) AS profit, COALESCE(SUM(i.purchase_cost*i.qty),0) AS cost
       FROM sale_items i JOIN sales s ON s.id = i.sale_id WHERE s.date >= ? GROUP BY ym ORDER BY ym`, [`${months[0]}-01`]) as { ym: string; profit: number; cost: number }[];

  const monthly = months.map((ym) => {
    const sale = monthlyRows.find((r) => r.ym === ym);
    const profit = monthlyProfitRows.find((r) => r.ym === ym);
    const d = new Date(`${ym}-01T00:00:00`);
    return {
      month: d.toLocaleDateString("en-IN", { month: "short" }),
      ym,
      revenue: Math.round(Number(sale?.revenue ?? 0)),
      net: Math.round(Number(sale?.net ?? 0)),
      gst: Math.round(Number(sale?.gst ?? 0)),
      invoices: Number(sale?.invoices ?? 0),
      profit: Math.round(Number(profit?.profit ?? 0)),
      cost: Math.round(Number(profit?.cost ?? 0)),
    };
  });

  const categoryMap = new Map<string, { value: number; items: number; gold: number }>();
  for (const p of inStock) {
    const entry = categoryMap.get(p.category) ?? { value: 0, items: 0, gold: 0 };
    entry.value += (p.market_value ?? 0) * p.stock_qty;
    entry.items += p.stock_qty;
    entry.gold += p.net_gold_weight * p.stock_qty;
    categoryMap.set(p.category, entry);
  }
  const categoryValues = [...categoryMap.entries()]
    .map(([category, v]) => ({ category, value: Math.round(v.value), items: v.items, gold: Math.round(v.gold * 100) / 100 }))
    .sort((a, b) => b.value - a.value);

  const silverTrend = (await db.all("SELECT date, silver FROM gold_rates ORDER BY date DESC LIMIT 30", []) as { date: string; silver: number }[])
    .reverse()
    .map((r) => ({
      date: r.date.slice(5),
      "925": Math.round(Number(r.silver) * 100) / 100,
      "999": Math.round(Number(r.silver) * 1.06 * 100) / 100,
    }));

  const bestSellers = await db.all(`SELECT i.name, i.category, i.sku, i.image, COALESCE(SUM(i.qty),0) AS qty,
              COALESCE(SUM(i.selling_price*i.qty - i.discount),0) AS revenue, COALESCE(SUM(i.profit),0) AS profit
       FROM sale_items i GROUP BY i.name ORDER BY revenue DESC LIMIT 5`, []) as Record<string, unknown>[];

  const recentSales = await db.all(`SELECT s.*, (SELECT COALESCE(SUM(profit),0) FROM sale_items i WHERE i.sale_id = s.id) AS profit,
              (SELECT COUNT(*) FROM sale_items i WHERE i.sale_id = s.id) AS item_count
       FROM sales s ORDER BY s.date DESC, s.id DESC LIMIT 6`, []) as Record<string, unknown>[];

  const lowStock = products
    .filter((p) => p.stock_qty > 0 && p.stock_qty <= lowStockThreshold)
    .concat(products.filter((p) => p.stock_qty === 0).slice(0, 2))
    .slice(0, 5);

  const recentProducts = products.slice(0, 4);

  const prevMonth = monthly[monthly.length - 2]?.revenue ?? 0;
  const thisMonth = monthly[monthly.length - 1]?.revenue ?? 0;
  const revenueGrowth = prevMonth > 0 ? ((thisMonth - prevMonth) / prevMonth) * 100 : 0;
  const prevProfit = monthly[monthly.length - 2]?.profit ?? 0;
  const profitGrowth = prevProfit > 0 ? ((monthly[monthly.length - 1]?.profit ?? 0) - prevProfit) / prevProfit * 100 : 0;

  return ok({
    stats: {
      stockValue: Math.round(stockValue),
      stockSellingValue: Math.round(stockSellingValue),
      inventoryCost: Math.round(inventoryCost),
      totalItems,
      goldWeight: Math.round(goldWeight * 100) / 100,
      diamondWeight: Math.round(diamondWeight * 100) / 100,
      stoneWeight: Math.round(stoneWeight * 100) / 100,
      investments: Math.round(Number(investAgg.invested ?? 0)),
      investmentValue: Math.round(Number(investAgg.current_value ?? 0)),
      investmentCount: Number(investAgg.count ?? 0),
      totalInvestment: Math.round(inventoryCost + Number(investAgg.invested ?? 0)),
      invoices: Number(salesAgg.invoices ?? 0),
      revenue: Math.round(Number(salesAgg.revenue ?? 0)),
      paid: Math.round(Number(salesAgg.paid ?? 0)),
      pending: Math.round(Number(salesAgg.pending ?? 0)),
      gst: Math.round(Number(salesAgg.gst ?? 0)),
      discount: Math.round(Number(salesAgg.discount ?? 0)),
      profit: Math.round(Number(profitAgg.profit ?? 0)),
      cogs: Math.round(Number(costAgg.cost ?? 0)),
      expenses: Math.round(Number(expenseAgg.total ?? 0)),
      customers: Number(customerCount),
      revenueGrowth: Math.round(revenueGrowth * 10) / 10,
      profitGrowth: Math.round(profitGrowth * 10) / 10,
    },
    monthly,
    categoryValues,
    silverTrend,
    bestSellers,
    recentSales: recentSales.map((s) => ({
      id: Number(s.id),
      invoice_no: String(s.invoice_no),
      date: String(s.date),
      customer_name: String(s.customer_name),
      total: Number(s.total),
      payment_status: String(s.payment_status),
      item_count: Number(s.item_count),
      profit: Number(s.profit),
    })),
    lowStock: lowStock.map((p: Product) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      images: p.images,
      stock_qty: p.stock_qty,
      status: p.status,
      selling_price: p.selling_price,
    })),
    recentProducts,
    latestRates: rates,
    lastRateDate: (
      await db.get("SELECT date FROM gold_rates ORDER BY date DESC LIMIT 1", []) as { date: string } | undefined
    )?.date,
  });
}

function lastMonths(count: number) {
  const out: string[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = count - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}
