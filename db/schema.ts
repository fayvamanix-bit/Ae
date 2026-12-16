// ShopManager — schéma PostgreSQL central (une seule base pour toutes les plateformes).
// Montants en centimes (integer). Multi-tenant : organization_id + shop_id partout.
// Le DDL équivalent, appliqué par `npm run db:init`, est dans db/init.sql.
import {
  index, integer, pgEnum, pgTable, text, timestamp,
} from "drizzle-orm/pg-core";

export const planEnum = pgEnum("plan", ["FREE", "PRO", "BUSINESS", "ENTERPRISE"]);
export const roleEnum = pgEnum("role", ["OWNER", "MANAGER", "SELLER", "ACCOUNTANT"]);
// MOBILE_MONEY = enregistré manuellement, aucune intégration opérateur confirmée.
export const paymentMethodEnum = pgEnum("payment_method", ["CASH", "MOBILE_MONEY", "CARD", "CREDIT"]);
export const alertLevelEnum = pgEnum("alert_level", ["INFO", "WARNING", "CRITICAL"]);

const id = () => text("id").primaryKey();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const organizations = pgTable("organizations", {
  id: id(), name: text("name").notNull(), plan: planEnum("plan").notNull().default("FREE"), createdAt: createdAt(),
});

export const users = pgTable("users", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(), email: text("email").notNull().unique(),
  role: roleEnum("role").notNull().default("SELLER"), createdAt: createdAt(),
});

export const shops = pgTable("shops", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(), city: text("city"), createdAt: createdAt(),
}, (t) => [index("shops_org_idx").on(t.organizationId)]);

export const products = pgTable("products", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  shopId: text("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  name: text("name").notNull(), sku: text("sku"), barcode: text("barcode"),
  category: text("category").notNull().default("Général"),
  costCents: integer("cost_cents").notNull().default(0),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull().default(0),
  lowStockAt: integer("low_stock_at").notNull().default(5),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("products_org_shop_idx").on(t.organizationId, t.shopId)]);

export const customers = pgTable("customers", {
  id: id(), organizationId: text("organization_id").notNull(),
  name: text("name").notNull(), phone: text("phone"), createdAt: createdAt(),
}, (t) => [index("customers_org_idx").on(t.organizationId)]);

export const suppliers = pgTable("suppliers", {
  id: id(), organizationId: text("organization_id").notNull(),
  name: text("name").notNull(), phone: text("phone"), createdAt: createdAt(),
}, (t) => [index("suppliers_org_idx").on(t.organizationId)]);

export const sales = pgTable("sales", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  shopId: text("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  sellerId: text("seller_id").references(() => users.id),
  customerId: text("customer_id").references(() => customers.id),
  totalCents: integer("total_cents").notNull(),
  costCents: integer("cost_cents").notNull().default(0),
  discountCents: integer("discount_cents").notNull().default(0),
  paidCents: integer("paid_cents").notNull().default(0),
  method: paymentMethodEnum("method").notNull().default("CASH"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }), // annulation tracée, jamais de suppression
  createdAt: createdAt(),
}, (t) => [index("sales_org_shop_date_idx").on(t.organizationId, t.shopId, t.createdAt)]);

export const saleItems = pgTable("sale_items", {
  id: id(),
  saleId: text("sale_id").notNull().references(() => sales.id, { onDelete: "cascade" }),
  productId: text("product_id").notNull().references(() => products.id),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  unitCostCents: integer("unit_cost_cents").notNull(),
});

export const expenses = pgTable("expenses", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  shopId: text("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  label: text("label").notNull(), category: text("category").notNull().default("Divers"),
  amountCents: integer("amount_cents").notNull(), createdAt: createdAt(),
}, (t) => [index("expenses_org_shop_date_idx").on(t.organizationId, t.shopId, t.createdAt)]);

export const alerts = pgTable("alerts", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  shopId: text("shop_id").references(() => shops.id, { onDelete: "cascade" }),
  level: alertLevelEnum("level").notNull().default("WARNING"),
  title: text("title").notNull(), detail: text("detail").notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }), createdAt: createdAt(),
}, (t) => [index("alerts_org_date_idx").on(t.organizationId, t.createdAt)]);

// Journal d'audit append-only côté application (aucune route de modification/suppression).
export const auditLogs = pgTable("audit_logs", {
  id: id(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  actorId: text("actor_id").references(() => users.id),
  action: text("action").notNull(), detail: text("detail").notNull(), createdAt: createdAt(),
}, (t) => [index("audit_org_date_idx").on(t.organizationId, t.createdAt)]);
