import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { ensureSchema, getDb, hasDatabase } from "./db";
import { alerts, auditLogs, expenses, organizations, products, saleItems, sales, shops } from "@/db/schema";
import { estimatedProfitCents, saleTotals } from "./calc";
import type { DashboardState, Product } from "./types";

// ---------------------------------------------------------------------------
// Couche données. Deux modes, une seule interface :
//  - "database" : PostgreSQL central via Drizzle ORM (DATABASE_URL défini).
//  - "demo"     : données d'exemple en mémoire, clairement étiquetées dans
//                 l'interface, perdues au redémarrage. Jamais pour de vrais clients.
// ---------------------------------------------------------------------------

export interface NewProduct { shopId: string; name: string; category: string; costCents: number; priceCents: number; stock: number }
export interface NewSale { shopId: string; items: { productId: string; quantity: number }[]; discountCents: number; paidCents: number; method: string }
export interface NewExpense { shopId: string; label: string; category: string; amountCents: number }

const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

// --- Mode démonstration ------------------------------------------------------
interface DemoState extends Omit<DashboardState, "mode" | "kpis"> {}
const g = globalThis as unknown as { demo?: DemoState };

function demoState(): DemoState {
  if (!g.demo) {
    const s1 = "demo-boutique-centre", s2 = "demo-boutique-marche";
    g.demo = {
      shops: [
        { id: s1, name: "Boutique Centre (exemple)", city: "Lubumbashi" },
        { id: s2, name: "Boutique Marché (exemple)", city: "Lubumbashi" },
      ],
      products: [
        { id: "p1", shopId: s1, name: "Huile végétale 1 L", category: "Alimentation", costCents: 180, priceCents: 250, stock: 42, lowStockAt: 10 },
        { id: "p2", shopId: s1, name: "Riz 5 kg", category: "Alimentation", costCents: 420, priceCents: 550, stock: 18, lowStockAt: 5 },
        { id: "p3", shopId: s1, name: "Savon ménager", category: "Hygiène", costCents: 40, priceCents: 75, stock: 4, lowStockAt: 10 },
        { id: "p4", shopId: s2, name: "Sucre 1 kg", category: "Alimentation", costCents: 110, priceCents: 150, stock: 60, lowStockAt: 15 },
        { id: "p5", shopId: s2, name: "Lait en poudre 400 g", category: "Alimentation", costCents: 260, priceCents: 350, stock: 25, lowStockAt: 8 },
      ],
      sales: [
        { id: "v1", shopId: s1, totalCents: 1375, paidCents: 1375, method: "CASH", createdAt: now(), itemCount: 5 },
        { id: "v2", shopId: s2, totalCents: 700, paidCents: 400, method: "MOBILE_MONEY", createdAt: now(), itemCount: 2 },
      ],
      expenses: [
        { id: "e1", shopId: s1, label: "Transport marchandises", category: "Transport", amountCents: 500, createdAt: now() },
      ],
      alerts: [
        { id: "a1", level: "WARNING", title: "Stock bas : Savon ménager", detail: "Il ne reste que 4 unités à la Boutique Centre.", createdAt: now() },
      ],
      audit: [
        { id: "au1", action: "DEMO", detail: "Mode démonstration démarré (aucune base configurée).", createdAt: now() },
      ],
    };
  }
  return g.demo;
}

function kpisFrom(state: Omit<DashboardState, "mode" | "kpis">, cogsCents: number): DashboardState["kpis"] {
  const revenue = state.sales.reduce((s, v) => s + v.totalCents, 0);
  const expenses = state.expenses.reduce((s, e) => s + e.amountCents, 0);
  return {
    revenueCents: revenue,
    cogsCents,
    expensesCents: expenses,
    profitCents: estimatedProfitCents(revenue, cogsCents, expenses),
    salesCount: state.sales.length,
    lowStockCount: state.products.filter((p) => p.stock <= p.lowStockAt).length,
    receivablesCents: state.sales.reduce((s, v) => s + Math.max(0, v.totalCents - v.paidCents), 0),
  };
}

// Démo : coût des ventes d'exemple + ventes créées pendant la session.
const gCogs = globalThis as unknown as { demoCogs?: number };

// --- Mode base de données (Drizzle + PostgreSQL) ------------------------------
type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function ensureOrganization(db: Db | Tx) {
  const [org] = await db.select().from(organizations).orderBy(asc(organizations.createdAt)).limit(1);
  if (org) return org;
  const id = randomUUID();
  const [created] = await db.insert(organizations).values({ id, name: "Mon entreprise" }).returning();
  await db.insert(shops).values({ id: randomUUID(), organizationId: id, name: "Boutique principale" });
  await db.insert(auditLogs).values({
    id: randomUUID(), organizationId: id, action: "BOOTSTRAP",
    detail: "Organisation et boutique principale créées.",
  });
  return created;
}

const METHODS = ["CASH", "MOBILE_MONEY", "CARD", "CREDIT"] as const;
type Method = (typeof METHODS)[number];
const asMethod = (m: string): Method => (METHODS.includes(m as Method) ? (m as Method) : "CASH");

// --- Interface publique --------------------------------------------------------
export async function getState(): Promise<DashboardState> {
  if (!hasDatabase) {
    const d = demoState();
    return { mode: "demo", ...d, kpis: kpisFrom(d, gCogs.demoCogs ?? 1210) };
  }
  await ensureSchema();
  const db = getDb();
  const org = await ensureOrganization(db);
  const [shopRows, productRows, saleRows, expenseRows, alertRows, auditRows] = await Promise.all([
    db.select().from(shops).where(eq(shops.organizationId, org.id)).orderBy(asc(shops.createdAt)),
    db.select().from(products).where(eq(products.organizationId, org.id)).orderBy(asc(products.name)),
    db.select().from(sales)
      .where(and(eq(sales.organizationId, org.id), isNull(sales.cancelledAt)))
      .orderBy(desc(sales.createdAt)).limit(100),
    db.select().from(expenses).where(eq(expenses.organizationId, org.id)).orderBy(desc(expenses.createdAt)).limit(100),
    db.select().from(alerts)
      .where(and(eq(alerts.organizationId, org.id), isNull(alerts.resolvedAt)))
      .orderBy(desc(alerts.createdAt)).limit(50),
    db.select().from(auditLogs).where(eq(auditLogs.organizationId, org.id)).orderBy(desc(auditLogs.createdAt)).limit(50),
  ]);
  const itemCounts = new Map<string, number>();
  if (saleRows.length) {
    const items = await db.select().from(saleItems);
    for (const i of items) itemCounts.set(i.saleId, (itemCounts.get(i.saleId) ?? 0) + i.quantity);
  }
  const state: Omit<DashboardState, "mode" | "kpis"> = {
    shops: shopRows.map((s) => ({ id: s.id, name: s.name, city: s.city })),
    products: productRows.map((p): Product => ({
      id: p.id, shopId: p.shopId, name: p.name, category: p.category,
      costCents: p.costCents, priceCents: p.priceCents, stock: p.stock, lowStockAt: p.lowStockAt,
    })),
    sales: saleRows.map((v) => ({
      id: v.id, shopId: v.shopId, totalCents: v.totalCents, paidCents: v.paidCents,
      method: v.method, createdAt: v.createdAt.toISOString(), itemCount: itemCounts.get(v.id) ?? 0,
    })),
    expenses: expenseRows.map((e) => ({
      id: e.id, shopId: e.shopId, label: e.label, category: e.category,
      amountCents: e.amountCents, createdAt: e.createdAt.toISOString(),
    })),
    alerts: alertRows.map((a) => ({ id: a.id, level: a.level, title: a.title, detail: a.detail, createdAt: a.createdAt.toISOString() })),
    audit: auditRows.map((a) => ({ id: a.id, action: a.action, detail: a.detail, createdAt: a.createdAt.toISOString() })),
  };
  const cogs = saleRows.reduce((s, v) => s + v.costCents, 0);
  return { mode: "database", ...state, kpis: kpisFrom(state, cogs) };
}

export async function createProduct(input: NewProduct): Promise<void> {
  if (!input.name.trim() || input.priceCents <= 0) throw new Error("Nom et prix de vente requis.");
  if (!hasDatabase) {
    const d = demoState();
    d.products.unshift({ id: uid(), lowStockAt: 5, ...input });
    d.audit.unshift({ id: uid(), action: "PRODUCT_CREATED", detail: `Produit « ${input.name} » ajouté (démo).`, createdAt: now() });
    return;
  }
  await ensureSchema();
  const db = getDb();
  await db.transaction(async (tx) => {
    const org = await ensureOrganization(tx);
    await tx.insert(products).values({ id: randomUUID(), organizationId: org.id, ...input });
    await tx.insert(auditLogs).values({
      id: randomUUID(), organizationId: org.id, action: "PRODUCT_CREATED",
      detail: `Produit « ${input.name} » ajouté, stock initial ${input.stock}.`,
    });
  });
}

export async function createSale(input: NewSale): Promise<{ totalCents: number }> {
  if (!input.items.length) throw new Error("Le panier est vide.");
  if (!hasDatabase) {
    const d = demoState();
    const lines = input.items.map((i) => {
      const p = d.products.find((x) => x.id === i.productId && x.shopId === input.shopId);
      if (!p) throw new Error("Produit introuvable dans cette boutique.");
      if (p.stock < i.quantity) throw new Error(`Stock insuffisant pour « ${p.name} ».`);
      return { p, quantity: i.quantity, unitPriceCents: p.priceCents, unitCostCents: p.costCents };
    });
    const totals = saleTotals(lines, input.discountCents);
    for (const l of lines) {
      l.p.stock -= l.quantity;
      if (l.p.stock <= l.p.lowStockAt) {
        d.alerts.unshift({
          id: uid(), level: l.p.stock === 0 ? "CRITICAL" : "WARNING",
          title: `Stock bas : ${l.p.name}`, detail: `Il reste ${l.p.stock} unité(s).`, createdAt: now(),
        });
      }
    }
    gCogs.demoCogs = (gCogs.demoCogs ?? 1210) + totals.costCents;
    d.sales.unshift({
      id: uid(), shopId: input.shopId, totalCents: totals.totalCents,
      paidCents: Math.min(input.paidCents, totals.totalCents), method: input.method,
      createdAt: now(), itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    });
    d.audit.unshift({ id: uid(), action: "SALE_CREATED", detail: `Vente de ${(totals.totalCents / 100).toFixed(2)} $ enregistrée (démo).`, createdAt: now() });
    return { totalCents: totals.totalCents };
  }
  await ensureSchema();
  const db = getDb();
  return db.transaction(async (tx) => {
    const org = await ensureOrganization(tx);
    const lines = [];
    for (const i of input.items) {
      const [p] = await tx.select().from(products)
        .where(and(eq(products.id, i.productId), eq(products.shopId, input.shopId), eq(products.organizationId, org.id)))
        .limit(1);
      if (!p) throw new Error("Produit introuvable dans cette boutique.");
      if (p.stock < i.quantity) throw new Error(`Stock insuffisant pour « ${p.name} ».`);
      lines.push({ p, quantity: i.quantity, unitPriceCents: p.priceCents, unitCostCents: p.costCents });
    }
    const totals = saleTotals(lines, input.discountCents);
    const saleId = randomUUID();
    await tx.insert(sales).values({
      id: saleId, organizationId: org.id, shopId: input.shopId,
      totalCents: totals.totalCents, costCents: totals.costCents, discountCents: input.discountCents,
      paidCents: Math.min(input.paidCents, totals.totalCents), method: asMethod(input.method),
    });
    await tx.insert(saleItems).values(lines.map((l) => ({
      id: randomUUID(), saleId, productId: l.p.id, quantity: l.quantity,
      unitPriceCents: l.unitPriceCents, unitCostCents: l.unitCostCents,
    })));
    for (const l of lines) {
      const [updated] = await tx.update(products)
        .set({ stock: sql`${products.stock} - ${l.quantity}`, updatedAt: new Date() })
        .where(eq(products.id, l.p.id))
        .returning();
      if (updated.stock <= updated.lowStockAt) {
        await tx.insert(alerts).values({
          id: randomUUID(), organizationId: org.id, shopId: input.shopId,
          level: updated.stock === 0 ? "CRITICAL" : "WARNING",
          title: `Stock bas : ${updated.name}`, detail: `Il reste ${updated.stock} unité(s).`,
        });
      }
    }
    await tx.insert(auditLogs).values({
      id: randomUUID(), organizationId: org.id, action: "SALE_CREATED",
      detail: `Vente ${saleId} de ${(totals.totalCents / 100).toFixed(2)} $ (${input.method}).`,
    });
    return { totalCents: totals.totalCents };
  });
}

export async function createExpense(input: NewExpense): Promise<void> {
  if (!input.label.trim() || input.amountCents <= 0) throw new Error("Libellé et montant requis.");
  if (!hasDatabase) {
    const d = demoState();
    d.expenses.unshift({ id: uid(), createdAt: now(), ...input });
    d.audit.unshift({ id: uid(), action: "EXPENSE_CREATED", detail: `Dépense « ${input.label} » enregistrée (démo).`, createdAt: now() });
    return;
  }
  await ensureSchema();
  const db = getDb();
  await db.transaction(async (tx) => {
    const org = await ensureOrganization(tx);
    await tx.insert(expenses).values({ id: randomUUID(), organizationId: org.id, ...input });
    await tx.insert(auditLogs).values({
      id: randomUUID(), organizationId: org.id, action: "EXPENSE_CREATED",
      detail: `Dépense « ${input.label} » de ${(input.amountCents / 100).toFixed(2)} $.`,
    });
  });
}
