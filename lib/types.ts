export type Product = {
  id: number;
  sku: string;
  name: string;
  category: string;
  type: string;
  purity: string;
  images: string[];
  gross_weight: number;
  net_gold_weight: number;
  stone_weight: number;
  diamond_weight: number;
  making_charges: number;
  making_type: "fixed" | "per_gram";
  wastage_pct: number;
  diamond_rate: number;
  stone_cost: number;
  purchase_price: number;
  mrp: number;
  selling_price: number;
  purchase_breakdown: Record<string, number> | null;
  stock_qty: number;
  status: "Available" | "Reserved" | "Sold";
  date_added: string;
  notes: string;
  market_value?: number;
  breakdown?: Record<string, number>;
};

export type GoldRateRow = {
  id: number;
  date: string;
  rate24: number;
  rate22: number;
  rate18: number;
  silver: number;
  diamond: number;
  created_at: string;
};

export type Investment = {
  id: number;
  code: string;
  type: string;
  date: string;
  quantity: number;
  unit: string;
  purchase_rate: number;
  amount: number;
  current_rate: number;
  notes: string;
  attachment: string;
  current_value: number;
  pnl: number;
  pnl_pct: number;
};

export type Customer = {
  id: number;
  code: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  created_at: string;
  purchase_count?: number;
  total_purchase?: number;
  outstanding?: number;
};

export type Sale = {
  id: number;
  invoice_no: string;
  date: string;
  customer_id: number | null;
  customer_name: string;
  contact: string;
  subtotal: number;
  discount: number;
  gst_pct: number;
  gst_amount: number;
  total: number;
  payment_method: string;
  payment_status: string;
  paid_amount: number;
  notes: string;
  profit?: number;
  item_count?: number;
};

export type SaleItem = {
  id: number;
  sale_id: number;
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
  gst_amount: number;
  net_sales: number;
  profit: number;
};

export type Expense = {
  id: number;
  date: string;
  category: string;
  description: string;
  amount: number;
};

export type Settings = {
  businessName: string;
  tagline: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  currency: string;
  gstPct: number;
  defaultMakingPct: number;
  defaultWastagePct: number;
  makingChargeMode: "fixed" | "per_gram";
  invoicePrefix: string;
  invoiceTerms: string;
  invoiceNotes: string;
  lowStockThreshold: number;
  purityRates: Record<string, number>;
  rolePermissions: { role: string; permissions: string[] }[];
  logoText: string;
  team: TeamMember[];
};

export type TeamMember = {
  name: string;
  email: string;
  role: string;
};
