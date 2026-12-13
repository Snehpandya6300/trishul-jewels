export type GoldRates = {
  rate24: number;
  rate22: number;
  rate18: number;
  silver: number;
  diamond: number;
};

export type PriceInput = {
  goldRate: number;
  netGoldWeight: number;
  grossWeight?: number;
  wastagePct: number;
  makingCharges: number;
  makingType: "fixed" | "per_gram";
  diamondWeight?: number;
  diamondRate?: number;
  stoneCost?: number;
  discount?: number;
  gstPct?: number;
};

export type PriceBreakdown = {
  goldValue: number;
  wastageCost: number;
  makingCost: number;
  diamondCost: number;
  stoneCost: number;
  subtotal: number;
  discount: number;
  taxable: number;
  gstAmount: number;
  finalPrice: number;
};

const r2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

export type Metal = "silver" | "gold" | "imitation";

/** Which metal a purity label belongs to. Imitation pieces carry no metal value. */
export function metalOf(purity: string | null | undefined): Metal {
  const p = String(purity ?? "").toUpperCase().trim();
  if (!p || p.startsWith("IMIT") || p.startsWith("NONE")) return "imitation";
  if (p.startsWith("925") || p.startsWith("999") || p.includes("SILVER")) return "silver";
  return "gold";
}

export const isImitationPurity = (purity: string | null | undefined) => metalOf(purity) === "imitation";

export function metalLabel(purity: string | null | undefined): string {
  const metal = metalOf(purity);
  return metal === "silver" ? "Silver" : metal === "gold" ? "Gold" : "Imitation";
}

/**
 * ₹ per gram for a purity. 925 sterling uses the board silver rate, 999 fine
 * silver carries a small refining premium, and imitation has no metal value —
 * it is priced from making charges and components only.
 */
export function purityRate(purity: string | null | undefined, rates: GoldRates): number {
  const p = String(purity ?? "").toUpperCase();
  if (p.startsWith("24")) return rates.rate24;
  if (p.startsWith("22")) return rates.rate22;
  if (p.startsWith("18")) return rates.rate18;
  if (p.startsWith("925") || p.startsWith("SILVER")) return rates.silver;
  if (p.startsWith("999")) return r2(rates.silver * 1.06);
  if (p.startsWith("IMIT") || p.startsWith("NONE")) return 0;
  return rates.silver;
}

export function computePrice(input: PriceInput): PriceBreakdown {
  const goldRate = Math.max(0, Number(input.goldRate) || 0);
  const net = Math.max(0, Number(input.netGoldWeight) || 0);
  const gross = Math.max(0, Number(input.grossWeight ?? input.netGoldWeight) || 0);
  const wastagePct = Math.max(0, Number(input.wastagePct) || 0);
  const making = Math.max(0, Number(input.makingCharges) || 0);
  const diamondWeight = Math.max(0, Number(input.diamondWeight) || 0);
  const diamondRate = Math.max(0, Number(input.diamondRate) || 0);
  const stoneCost = Math.max(0, Number(input.stoneCost) || 0);
  const discount = Math.max(0, Number(input.discount) || 0);
  const gstPct = Math.max(0, Number(input.gstPct) || 0);

  const goldValue = net * goldRate;
  const wastageCost = goldValue * (wastagePct / 100);
  const makingCost = input.makingType === "per_gram" ? making * gross : making;
  const diamondCost = diamondWeight * diamondRate;
  const subtotal = goldValue + wastageCost + makingCost + diamondCost + stoneCost;
  const taxable = Math.max(0, subtotal - discount);
  const gstAmount = taxable * (gstPct / 100);

  return {
    goldValue: r2(goldValue),
    wastageCost: r2(wastageCost),
    makingCost: r2(makingCost),
    diamondCost: r2(diamondCost),
    stoneCost: r2(stoneCost),
    subtotal: r2(subtotal),
    discount: r2(discount),
    taxable: r2(taxable),
    gstAmount: r2(gstAmount),
    finalPrice: r2(taxable + gstAmount),
  };
}

export function computeProfit(params: {
  netSales: number;
  totalCost: number;
  taxCollected?: number;
  discount?: number;
}) {
  const netSales = Math.max(0, Number(params.netSales) || 0);
  const totalCost = Math.max(0, Number(params.totalCost) || 0);
  const profit = netSales - totalCost;
  const marginPct = totalCost > 0 ? (profit / totalCost) * 100 : 0;
  return {
    netSales: r2(netSales),
    totalCost: r2(totalCost),
    profit: r2(profit),
    marginPct: Math.round(marginPct * 10) / 10,
  };
}

export const round2 = r2;
