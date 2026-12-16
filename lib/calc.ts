// Calculs métier purs (testés dans tests/run.ts). Montants en centimes.

export interface SaleTotals {
  totalCents: number;
  costCents: number;
  marginCents: number;
}

export function saleTotals(
  items: { quantity: number; unitPriceCents: number; unitCostCents: number }[],
  discountCents = 0,
): SaleTotals {
  const gross = items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
  const cost = items.reduce((s, i) => s + i.quantity * i.unitCostCents, 0);
  const total = Math.max(0, gross - Math.max(0, discountCents));
  return { totalCents: total, costCents: cost, marginCents: total - cost };
}

/** Bénéfice estimé = chiffre d'affaires − coût des produits vendus − dépenses. */
export function estimatedProfitCents(revenueCents: number, cogsCents: number, expensesCents: number): number {
  return revenueCents - cogsCents - expensesCents;
}

export function formatMoney(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);
}

export function parseMoneyToCents(value: string | number): number {
  const n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(n) || n < 0) throw new Error("Montant invalide");
  return Math.round(n * 100);
}
