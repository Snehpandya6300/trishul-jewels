export function inr(n: number | null | undefined, opts: { decimals?: number; compact?: boolean } = {}) {
  const value = Number(n) || 0;
  if (opts.compact) {
    const abs = Math.abs(value);
    if (abs >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (abs >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    if (abs >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  }
  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: opts.decimals ?? 0,
    minimumFractionDigits: opts.decimals ?? 0,
  })}`;
}

export function num(n: number | null | undefined, decimals = 2) {
  return (Number(n) || 0).toLocaleString("en-IN", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });
}

export const gm = (n: number | null | undefined) => `${num(n, 2)} g`;
export const ct = (n: number | null | undefined) => `${num(n, 2)} ct`;

export function pct(n: number | null | undefined, decimals = 1) {
  const v = Number(n) || 0;
  return `${v > 0 ? "+" : ""}${num(v, decimals)}%`;
}

export function formatDate(input: string | Date | null | undefined, style: "short" | "long" | "month" = "short") {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input.length <= 10 ? `${input}T00:00:00` : input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  if (style === "long") return d.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
  if (style === "month") return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function cls(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export const CATEGORIES = [
  "Rings",
  "Necklaces",
  "Earrings",
  "Bracelets",
  "Bangles",
  "Chains",
  "Pendants",
  "Wedding Jewellery",
  "Imitation Jewellery",
  "Diamond Jewellery",
  "Custom Jewellery",
] as const;

export const JEWELLERY_TYPES = [
  "Bridal",
  "Daily Wear",
  "Statement",
  "Solitaire",
  "Antique",
  "Oxidised",
  "Temple",
  "Kundan",
  "Polki",
  "Meenakari",
  "AD Stone",
  "Modern",
  "Custom",
] as const;

/** 925 silver and imitation first — the metals this business actually sells. */
export const PURITIES = ["925 Silver", "999 Silver", "Imitation", "22K", "18K", "24K"] as const;

export const SILVER_PURITIES = ["925 Silver", "999 Silver"] as const;
export const GOLD_PURITIES = ["24K", "22K", "18K"] as const;

export const PAYMENT_METHODS = ["Cash", "UPI", "Bank Transfer", "Card", "Cheque"] as const;
export const PAYMENT_STATUSES = ["Paid", "Partial", "Pending"] as const;

export const CATEGORY_PREFIX: Record<string, string> = {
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

export function statusTone(status: string) {
  switch (status) {
    case "Paid":
    case "Available":
    case "Active":
    case "Sold":
      return "green";
    case "Partial":
    case "Reserved":
      return "gold";
    case "Pending":
    case "Low Stock":
      return "red";
    default:
      return "neutral";
  }
}
