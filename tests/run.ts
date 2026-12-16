import assert from "node:assert";
import { estimatedProfitCents, parseMoneyToCents, saleTotals } from "../lib/calc";

// Vente : 2 × 2,50 $ (coût 1,80 $) + 1 × 5,50 $ (coût 4,20 $), remise 0,50 $
const t = saleTotals(
  [
    { quantity: 2, unitPriceCents: 250, unitCostCents: 180 },
    { quantity: 1, unitPriceCents: 550, unitCostCents: 420 },
  ],
  50,
);
assert.equal(t.totalCents, 1000);
assert.equal(t.costCents, 780);
assert.equal(t.marginCents, 220);

// Remise supérieure au total : jamais négatif
assert.equal(saleTotals([{ quantity: 1, unitPriceCents: 100, unitCostCents: 60 }], 500).totalCents, 0);

// Bénéfice estimé du plan : CA 2 500 $ − coût 1 200 $ − dépenses 600 $ = 700 $
assert.equal(estimatedProfitCents(250000, 120000, 60000), 70000);

// Parsing monétaire (virgule française acceptée)
assert.equal(parseMoneyToCents("2,50"), 250);
assert.equal(parseMoneyToCents(15), 1500);
assert.throws(() => parseMoneyToCents("-1"));

console.log("Tous les tests passent ✔");
