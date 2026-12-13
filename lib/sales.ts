import { movementStatement, type DbApi, type SqlStatement } from "./db";

export type NewSaleItem = {
  product_id: number | null;
  sku?: string;
  name?: string;
  category?: string;
  image?: string;
  gold_weight?: number;
  purity?: string;
  qty: number;
  selling_price: number;
  discount?: number;
};

export type NewSale = {
  date?: string;
  customer_id?: number | null;
  customer_name: string;
  contact?: string;
  payment_method?: string;
  payment_status?: string;
  paid_amount?: number;
  discount?: number;
  gst_pct?: number;
  notes?: string;
  items: NewSaleItem[];
  invoice_no?: string;
};

/**
 * Creates a sale as one atomic D1 batch: snapshot each item's historical
 * purchase cost, deduct inventory, write stock movements and return the invoice.
 */
export async function createSale(db: DbApi, payload: NewSale) {
  if (!payload.items?.length) throw new Error("Add at least one jewellery item to the invoice.");
  const date = payload.date || new Date().toISOString().slice(0, 10);
  const gstPct = Math.max(0, Number(payload.gst_pct ?? 3));

  const resolved: {
    product_id: number | null;
    sku: string;
    name: string;
    category: string;
    image: string;
    gold_weight: number;
    purity: string;
    qty: number;
    purchase_cost: number;
    selling_price: number;
    discount: number;
    stock_before: number | null;
  }[] = [];

  for (const item of payload.items) {
    const id = item.product_id ? Number(item.product_id) : null;
    const product = id ? await db.get<Record<string, unknown>>("SELECT * FROM products WHERE id = ?", [id]) : undefined;
    if (id && !product) throw new Error("A selected product no longer exists.");

    const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
    if (product && Number(product.stock_qty) < qty) {
      throw new Error(`Only ${product.stock_qty} unit(s) of ${product.name} remain in stock.`);
    }
    const sellingPrice = Number(item.selling_price ?? 0);
    if (sellingPrice < 0) throw new Error("Selling price cannot be negative.");
    let images: string[] = [];
    if (product) {
      try {
        images = JSON.parse(String(product.images ?? "[]")) as string[];
      } catch {
        images = [];
      }
    }
    const unitCost = product ? Number(product.purchase_price ?? 0) : 0;

    resolved.push({
      product_id: id,
      sku: String(product?.sku ?? item.sku ?? "CUSTOM"),
      name: String(product?.name ?? item.name ?? "Custom item"),
      category: String(product?.category ?? item.category ?? "Custom Jewellery"),
      image: images[0] ?? item.image ?? "",
      gold_weight: Number(product?.net_gold_weight ?? item.gold_weight ?? 0),
      purity: String(product?.purity ?? item.purity ?? ""),
      qty,
      purchase_cost: unitCost,
      selling_price: sellingPrice,
      discount: Math.max(0, Number(item.discount) || 0),
      stock_before: product ? Number(product.stock_qty) : null,
    });
  }

  const itemsNet = resolved.reduce((sum, i) => sum + i.selling_price * i.qty - i.discount, 0);
  const invoiceDiscount = Math.max(0, Math.min(Number(payload.discount) || 0, itemsNet));
  const subtotal = itemsNet;
  const taxable = Math.max(0, subtotal - invoiceDiscount);
  const gstAmount = taxable * (gstPct / 100);
  const total = taxable + gstAmount;

  let paid = Number(payload.paid_amount ?? 0);
  const status = payload.payment_status || (paid >= total ? "Paid" : paid > 0 ? "Partial" : "Pending");
  if (status === "Paid" && paid === 0) paid = total;
  if (paid > total) paid = total;

  const year = new Date(date).getFullYear();
  const settingsRow = await db.get<{ data: string }>("SELECT data FROM settings WHERE id = 1");
  const settings = settingsRow ? (JSON.parse(settingsRow.data) as { invoicePrefix?: string }) : {};
  const prefix = settings.invoicePrefix || "INV";
  let invoiceNo = payload.invoice_no?.trim();
  if (!invoiceNo) {
    const count = await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM sales WHERE invoice_no LIKE ?", [
      `${prefix}-${year}-%`,
    ]);
    invoiceNo = `${prefix}-${year}-${String(Number(count?.c ?? 0) + 1).padStart(4, "0")}`;
  }

  const maxRow = await db.get<{ m: number }>("SELECT COALESCE(MAX(id),0) AS m FROM sales");
  const saleId = Number(maxRow?.m ?? 0) + 1;
  const maxItemRow = await db.get<{ m: number }>("SELECT COALESCE(MAX(id),0) AS m FROM sale_items");
  const firstItemId = Number(maxItemRow?.m ?? 0) + 1;
  const now = new Date().toISOString();

  const statements: SqlStatement[] = [
    {
      sql: `INSERT INTO sales (id, invoice_no, date, customer_id, customer_name, contact, subtotal, discount, gst_pct, gst_amount, total, payment_method, payment_status, paid_amount, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        saleId,
        invoiceNo,
        date,
        payload.customer_id ?? null,
        payload.customer_name,
        payload.contact ?? "",
        subtotal,
        invoiceDiscount,
        gstPct,
        gstAmount,
        total,
        payload.payment_method ?? "Cash",
        status,
        paid,
        payload.notes ?? "",
        now,
      ],
    },
  ];

  const discountShare = subtotal > 0 ? invoiceDiscount / subtotal : 0;
  let profitTotal = 0;

  resolved.forEach((item, index) => {
    const netSales = (item.selling_price * item.qty - item.discount) * (1 - discountShare);
    const grossSale = item.selling_price * item.qty - item.discount;
    const itemGst = subtotal > 0 ? gstAmount * (grossSale / subtotal) : 0;
    const profit = netSales - item.purchase_cost * item.qty;
    profitTotal += Math.round(profit * 100) / 100;

    statements.push({
      sql: `INSERT INTO sale_items (id, sale_id, product_id, sku, name, category, image, gold_weight, purity, qty, purchase_cost, selling_price, discount, gst_amount, net_sales, profit)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        firstItemId + index,
        saleId,
        item.product_id,
        item.sku,
        item.name,
        item.category,
        item.image,
        item.gold_weight,
        item.purity,
        item.qty,
        item.purchase_cost,
        item.selling_price,
        item.discount,
        Math.round(itemGst * 100) / 100,
        Math.round(netSales * 100) / 100,
        Math.round(profit * 100) / 100,
      ],
    });

    if (item.product_id !== null && item.stock_before !== null) {
      const after = Math.max(0, item.stock_before - item.qty);
      statements.push({
        sql: "UPDATE products SET stock_qty = ?, status = ? WHERE id = ?",
        params: [after, after === 0 ? "Sold" : "Available", item.product_id],
      });
      statements.push(
        movementStatement({
          product_id: item.product_id,
          sku: item.sku,
          name: item.name,
          type: "SALE",
          qty: -item.qty,
          reason: `Sold on ${invoiceNo}`,
          ref: invoiceNo,
          date,
        })
      );
    }
  });

  await db.batch(statements);
  return { id: saleId, invoice_no: invoiceNo, total, gst: gstAmount, profit: profitTotal };
}

export async function saleProfit(db: DbApi, saleId: number) {
  const row = await db.get<{ p: number }>(
    "SELECT COALESCE(SUM(profit),0) AS p FROM sale_items WHERE sale_id = ?",
    [saleId]
  );
  return Number(row?.p ?? 0);
}
