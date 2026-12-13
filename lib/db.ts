import { getCloudflareContext } from "@opennextjs/cloudflare";
import { computePrice, purityRate, type GoldRates } from "./calc";
import type { Product } from "./types";

/* ------------------------------------------------------------------ */
/* Minimal D1 surface — keeps the data layer Workers compatible.       */
/* ------------------------------------------------------------------ */

type D1Meta = { last_row_id?: number; changes?: number; rows_written?: number };
type D1Result<T> = { results?: T[]; success?: boolean; meta?: D1Meta };
type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result<unknown>>;
};
export type D1Binding = {
  prepare(sql: string): D1Statement;
  batch<T = Record<string, unknown>>(statements: D1Statement[]): Promise<D1Result<T>[]>;
  exec(sql: string): Promise<unknown>;
};

export type SqlStatement = { sql: string; params?: unknown[] };
export type RunResult = { lastInsertRowid: number; changes: number };

export interface DbApi {
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<RunResult>;
  batch(statements: SqlStatement[]): Promise<RunResult[]>;
  exec(sql: string): Promise<void>;
}

export type RawDb = DbApi;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  type TEXT DEFAULT '',
  purity TEXT DEFAULT '925 Silver',
  images TEXT NOT NULL DEFAULT '[]',
  gross_weight REAL DEFAULT 0,
  net_gold_weight REAL DEFAULT 0,
  stone_weight REAL DEFAULT 0,
  diamond_weight REAL DEFAULT 0,
  making_charges REAL DEFAULT 0,
  making_type TEXT DEFAULT 'fixed',
  wastage_pct REAL DEFAULT 0,
  diamond_rate REAL DEFAULT 0,
  stone_cost REAL DEFAULT 0,
  mrp REAL DEFAULT 0,
  selling_price REAL DEFAULT 0,
  purchase_price REAL DEFAULT 0,
  purchase_breakdown TEXT,
  stock_qty INTEGER DEFAULT 1,
  status TEXT DEFAULT 'Available',
  date_added TEXT NOT NULL,
  notes TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS gold_rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT UNIQUE NOT NULL,
  rate24 REAL NOT NULL,
  rate22 REAL NOT NULL,
  rate18 REAL NOT NULL,
  silver REAL NOT NULL,
  diamond REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS investments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL,
  date TEXT NOT NULL,
  quantity REAL DEFAULT 0,
  unit TEXT DEFAULT 'g',
  purchase_rate REAL DEFAULT 0,
  amount REAL NOT NULL,
  current_rate REAL DEFAULT 0,
  notes TEXT DEFAULT '',
  attachment TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_no TEXT UNIQUE NOT NULL,
  date TEXT NOT NULL,
  customer_id INTEGER,
  customer_name TEXT NOT NULL,
  contact TEXT DEFAULT '',
  subtotal REAL DEFAULT 0,
  discount REAL DEFAULT 0,
  gst_pct REAL DEFAULT 0,
  gst_amount REAL DEFAULT 0,
  total REAL DEFAULT 0,
  payment_method TEXT DEFAULT 'Cash',
  payment_status TEXT DEFAULT 'Paid',
  paid_amount REAL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL,
  product_id INTEGER,
  sku TEXT DEFAULT '',
  name TEXT NOT NULL,
  category TEXT DEFAULT '',
  image TEXT DEFAULT '',
  gold_weight REAL DEFAULT 0,
  purity TEXT DEFAULT '',
  qty INTEGER DEFAULT 1,
  purchase_cost REAL DEFAULT 0,
  selling_price REAL DEFAULT 0,
  discount REAL DEFAULT 0,
  gst_amount REAL DEFAULT 0,
  net_sales REAL DEFAULT 0,
  profit REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER,
  sku TEXT DEFAULT '',
  name TEXT DEFAULT '',
  type TEXT NOT NULL,
  qty INTEGER NOT NULL,
  reason TEXT DEFAULT '',
  ref TEXT DEFAULT '',
  date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  category TEXT DEFAULT 'Operations',
  description TEXT DEFAULT '',
  amount REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
CREATE INDEX IF NOT EXISTS idx_items_sale ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_moves_product ON stock_movements(product_id);
`;

function normalize(params: unknown[] = []) {
  return params.map((p) =>
    p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p
  );
}

/* Hosts without a D1 binding (for example Vercel) can reach the same database
   over the Cloudflare REST API. Set these three variables there:
   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID and CLOUDFLARE_D1_TOKEN. */
function httpBinding(): D1Binding | null {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const token = process.env.CLOUDFLARE_D1_TOKEN ?? process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !databaseId || !token) return null;

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;

  async function post<T>(queries: SqlStatement[]): Promise<D1Result<T>[]> {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ batch: queries.map((q) => ({ sql: q.sql, params: normalize(q.params ?? []) })) }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as
      | { success?: boolean; result?: D1Result<T>[]; errors?: { message?: string }[] }
      | null;
    if (!res.ok || !payload?.success) {
      const reason = payload?.errors?.[0]?.message ?? `D1 HTTP request failed (${res.status}).`;
      throw new Error(reason);
    }
    return payload.result ?? [];
  }

  type HttpStatement = D1Statement & { sql: string; params: unknown[] };

  function statement(sql: string, params: unknown[] = []): HttpStatement {
    return {
      sql,
      params,
      bind(...values: unknown[]) {
        return statement(sql, values);
      },
      async all<R = Record<string, unknown>>() {
        const [result] = await post<R>([{ sql, params }]);
        return result ?? { results: [], success: true };
      },
      async run() {
        const [result] = await post<unknown>([{ sql, params }]);
        return result ?? { success: true };
      },
    };
  }

  return {
    prepare(sql: string) {
      return statement(sql);
    },
    async batch(statements: D1Statement[]) {
      return post(
        statements.map((s) => {
          const http = s as HttpStatement;
          return { sql: String(http.sql ?? ""), params: http.params ?? [] };
        })
      );
    },
    async exec(sql: string) {
      await post([{ sql }]);
    },
  };
}

async function binding(): Promise<D1Binding> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const db = (env as { DB?: D1Binding }).DB;
    if (db) return db;
  } catch {
    // Not running inside Cloudflare — fall through to the HTTP database.
  }
  const remote = httpBinding();
  if (remote) return remote;
  throw new Error(
    "No database is configured. Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID and CLOUDFLARE_D1_TOKEN."
  );
}

/** Direct D1 access without the one-time schema bootstrap. */
export const rawDb: RawDb = {
  async all<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    const res = await (await binding()).prepare(sql).bind(...normalize(params)).all<T>();
    return (res.results ?? []) as T[];
  },
  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    const rows = await rawDb.all<T>(sql, params);
    return rows[0];
  },
  async run(sql: string, params: unknown[] = []) {
    const res = await (await binding()).prepare(sql).bind(...normalize(params)).run();
    return {
      lastInsertRowid: Number(res.meta?.last_row_id ?? 0),
      changes: Number(res.meta?.changes ?? 0),
    };
  },
  async batch(statements: SqlStatement[]) {
    if (!statements.length) return [];
    const db = await binding();
    const prepared = statements.map((s) => db.prepare(s.sql).bind(...normalize(s.params ?? [])));
    const results = await db.batch(prepared);
    return results.map((r) => ({
      lastInsertRowid: Number(r.meta?.last_row_id ?? 0),
      changes: Number(r.meta?.changes ?? 0),
    }));
  },
  async exec(sql: string) {
    const db = await binding();
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = 0; i < statements.length; i += 40) {
      await db.batch(statements.slice(i, i + 40).map((s) => db.prepare(s)));
    }
  },
};

/* A brand-new workspace still needs a business profile for GST, invoicing
   and low-stock defaults — but no demo business records. */
export const DEFAULT_SETTINGS = {
  businessName: "Trishul Jewels",
  tagline: "925 Silver & Imitation Jewellery",
  ownerName: "Sneh Pandya",
  phone: "",
  email: "snehbeta@gmail.com",
  address: "Ahmedabad, Gujarat",
  gstin: "",
  currency: "INR",
  gstPct: 3,
  defaultMakingPct: 18,
  defaultWastagePct: 4,
  makingChargeMode: "per_gram",
  invoicePrefix: "INV",
  invoiceTerms: "Goods once sold are only exchangeable within 7 days with the original invoice. 925 silver pieces are hallmark-backed.",
  invoiceNotes: "Thank you for choosing Trishul Jewels. Every silver piece is 925 stamped and anti-tarnish coated.",
  lowStockThreshold: 2,
  purityRates: { "925 Silver": 112, "999 Silver": 119, "24K": 10200, "22K": 9350, "18K": 7650 },
  rolePermissions: [
    { role: "Owner", permissions: ["All modules", "Pricing controls", "User management", "Reports"] },
    { role: "Manager", permissions: ["Inventory", "Sales", "Customers", "Reports"] },
    { role: "Sales Executive", permissions: ["Catalog", "Sales", "Customers"] },
    { role: "Accounts", permissions: ["Sales", "Investments", "Reports", "Tax"] },
  ],
  logoText: "TJ",
  team: [
    { name: "Sneh Pandya", email: "snehbeta@gmail.com", role: "Owner" },
    { name: "Trishul Manager", email: "manager@trishuljewels.com", role: "Manager" },
    { name: "Trishul Sales", email: "sales@trishuljewels.com", role: "Sales Executive" },
  ],
};

let initPromise: Promise<void> | null = null;

function ensureReady(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await rawDb.exec(SCHEMA);
      if (!(await rawDb.get("SELECT 1 FROM settings WHERE id = 1"))) {
        await rawDb.run("INSERT INTO settings (id, data) VALUES (1, ?)", [JSON.stringify(DEFAULT_SETTINGS)]);
      }
    })().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

const api: DbApi = {
  async all<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    await ensureReady();
    return rawDb.all<T>(sql, params);
  },
  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    await ensureReady();
    return rawDb.get<T>(sql, params);
  },
  async run(sql: string, params: unknown[] = []) {
    await ensureReady();
    return rawDb.run(sql, params);
  },
  async batch(statements: SqlStatement[]) {
    await ensureReady();
    return rawDb.batch(statements);
  },
  async exec(sql: string) {
    await ensureReady();
    await rawDb.exec(sql);
  },
};

export function getDb(): DbApi {
  return api;
}

export async function latestRates(): Promise<GoldRates> {
  const db = getDb();
  const row = await db.get<{ rate24: number; rate22: number; rate18: number; silver: number; diamond: number }>(
    "SELECT * FROM gold_rates ORDER BY date DESC, id DESC LIMIT 1"
  );
  return {
    rate24: Number(row?.rate24 ?? 10200),
    rate22: Number(row?.rate22 ?? 9350),
    rate18: Number(row?.rate18 ?? 7650),
    silver: Number(row?.silver ?? 112),
    diamond: Number(row?.diamond ?? 68000),
  };
}

export async function getSettingsRaw(): Promise<Record<string, unknown>> {
  const db = getDb();
  const row = await db.get<{ data: string }>("SELECT data FROM settings WHERE id = 1");
  return row ? JSON.parse(row.data) : {};
}

export function productMarketValue(p: Product, rates: GoldRates) {
  return computePrice({
    goldRate: purityRate(p.purity, rates),
    netGoldWeight: p.net_gold_weight,
    grossWeight: p.gross_weight,
    wastagePct: p.wastage_pct,
    makingCharges: p.making_charges,
    makingType: p.making_type,
    diamondWeight: p.diamond_weight,
    diamondRate: p.diamond_rate || rates.diamond,
    stoneCost: p.stone_cost,
    gstPct: 3,
  });
}

export function mapProduct(row: Record<string, unknown>, rates: GoldRates): Product {
  const product: Product = {
    id: Number(row.id),
    sku: String(row.sku),
    name: String(row.name),
    category: String(row.category),
    type: String(row.type ?? ""),
    purity: String(row.purity ?? "925 Silver"),
    images: safeJson(String(row.images ?? "[]")),
    gross_weight: Number(row.gross_weight ?? 0),
    net_gold_weight: Number(row.net_gold_weight ?? 0),
    stone_weight: Number(row.stone_weight ?? 0),
    diamond_weight: Number(row.diamond_weight ?? 0),
    making_charges: Number(row.making_charges ?? 0),
    making_type: (row.making_type === "per_gram" ? "per_gram" : "fixed") as "fixed" | "per_gram",
    wastage_pct: Number(row.wastage_pct ?? 0),
    diamond_rate: Number(row.diamond_rate ?? 0),
    stone_cost: Number(row.stone_cost ?? 0),
    purchase_price: Number(row.purchase_price ?? 0),
    mrp: Number(row.mrp ?? 0),
    selling_price: Number(row.selling_price ?? 0),
    purchase_breakdown: row.purchase_breakdown ? safeJson(String(row.purchase_breakdown)) : null,
    stock_qty: Number(row.stock_qty ?? 0),
    status: String(row.status ?? "Available") as Product["status"],
    date_added: String(row.date_added),
    notes: String(row.notes ?? ""),
  };
  const breakdown = productMarketValue(product, rates);
  const storedSelling = Number(row.selling_price ?? 0);
  const storedMrp = Number(row.mrp ?? 0);
  // Prices are whatever the shop set — metal maths is only a fallback for
  // legacy rows saved before MRP/selling price existed.
  product.selling_price = storedSelling > 0 ? storedSelling : breakdown.finalPrice;
  product.mrp = storedMrp > 0 ? storedMrp : product.selling_price;
  product.market_value = product.selling_price;
  product.breakdown = breakdown as unknown as Record<string, number>;
  return product;
}

function safeJson<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return [] as unknown as T;
  }
}

export async function nextSku(category: string, purity: string): Promise<string> {
  const db = getDb();
  const prefixMap: Record<string, string> = {
    Rings: "RG",
    Necklaces: "NK",
    Earrings: "ER",
    Bracelets: "BR",
    Bangles: "BG",
    Chains: "CH",
    Pendants: "PD",
    "Wedding Jewellery": "WD",
    "Imitation Jewellery": "IM",
    "Diamond Jewellery": "DJ",
    "Custom Jewellery": "CJ",
  };
  const prefix = prefixMap[category] ?? "JW";
  const purityToken = String(purity || "925 Silver").toUpperCase();
  const p = purityToken.startsWith("925")
    ? "925"
    : purityToken.startsWith("999")
      ? "999"
      : purityToken.startsWith("IMIT") || purityToken.startsWith("NONE")
        ? "IMI"
        : purityToken.replace(/[^0-9K]/g, "") || "925";
  const row = await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM products");
  const base = 1000 + Number(row?.c ?? 0) + 1;
  let candidate = `${prefix}-${p}-${base}`;
  let bump = 0;
  while (await db.get("SELECT 1 FROM products WHERE sku = ?", [candidate])) {
    bump += 1;
    candidate = `${prefix}-${p}-${base + bump}`;
  }
  return candidate;
}

export async function nextInvoiceNo(date = new Date()): Promise<string> {
  const db = getDb();
  const year = date.getFullYear();
  const settings = (await getSettingsRaw()) as { invoicePrefix?: string };
  const prefix = settings.invoicePrefix || "INV";
  const row = await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM sales WHERE invoice_no LIKE ?", [
    `${prefix}-${year}-%`,
  ]);
  return `${prefix}-${year}-${String(Number(row?.c ?? 0) + 1).padStart(4, "0")}`;
}

export function movementStatement(m: {
  product_id: number;
  sku: string;
  name: string;
  type: string;
  qty: number;
  reason?: string;
  ref?: string;
  date?: string;
}): SqlStatement {
  return {
    sql: `INSERT INTO stock_movements (product_id, sku, name, type, qty, reason, ref, date)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      m.product_id,
      m.sku,
      m.name,
      m.type,
      m.qty,
      m.reason ?? "",
      m.ref ?? "",
      m.date ?? new Date().toISOString().slice(0, 10),
    ],
  };
}

export async function logMovement(
  db: DbApi,
  m: {
    product_id: number;
    sku: string;
    name: string;
    type: string;
    qty: number;
    reason?: string;
    ref?: string;
    date?: string;
  }
) {
  const statement = movementStatement(m);
  return db.run(statement.sql, statement.params);
}
