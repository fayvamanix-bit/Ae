-- ShopManager — création des tables PostgreSQL (idempotent).
-- Appliqué par : npm run db:init   (utilise DIRECT_URL ou DATABASE_URL)

DO $$ BEGIN CREATE TYPE plan AS ENUM ('FREE','PRO','BUSINESS','ENTERPRISE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE role AS ENUM ('OWNER','MANAGER','SELLER','ACCOUNTANT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method AS ENUM ('CASH','MOBILE_MONEY','CARD','CREDIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE alert_level AS ENUM ('INFO','WARNING','CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY, name text NOT NULL,
  plan plan NOT NULL DEFAULT 'FREE',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL, email text NOT NULL UNIQUE,
  role role NOT NULL DEFAULT 'SELLER',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS shops (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL, city text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shops_org_idx ON shops(organization_id);
CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  shop_id text NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  name text NOT NULL, sku text, barcode text,
  category text NOT NULL DEFAULT 'Général',
  cost_cents integer NOT NULL DEFAULT 0,
  price_cents integer NOT NULL,
  stock integer NOT NULL DEFAULT 0,
  low_stock_at integer NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_org_shop_idx ON products(organization_id, shop_id);
CREATE TABLE IF NOT EXISTS customers (
  id text PRIMARY KEY, organization_id text NOT NULL,
  name text NOT NULL, phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customers_org_idx ON customers(organization_id);
CREATE TABLE IF NOT EXISTS suppliers (
  id text PRIMARY KEY, organization_id text NOT NULL,
  name text NOT NULL, phone text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suppliers_org_idx ON suppliers(organization_id);
CREATE TABLE IF NOT EXISTS sales (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  shop_id text NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  seller_id text REFERENCES users(id),
  customer_id text REFERENCES customers(id),
  total_cents integer NOT NULL,
  cost_cents integer NOT NULL DEFAULT 0,
  discount_cents integer NOT NULL DEFAULT 0,
  paid_cents integer NOT NULL DEFAULT 0,
  method payment_method NOT NULL DEFAULT 'CASH',
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sales_org_shop_date_idx ON sales(organization_id, shop_id, created_at);
CREATE TABLE IF NOT EXISTS sale_items (
  id text PRIMARY KEY,
  sale_id text NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id),
  quantity integer NOT NULL,
  unit_price_cents integer NOT NULL,
  unit_cost_cents integer NOT NULL
);
CREATE TABLE IF NOT EXISTS expenses (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  shop_id text NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  label text NOT NULL, category text NOT NULL DEFAULT 'Divers',
  amount_cents integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS expenses_org_shop_date_idx ON expenses(organization_id, shop_id, created_at);
CREATE TABLE IF NOT EXISTS alerts (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  shop_id text REFERENCES shops(id) ON DELETE CASCADE,
  level alert_level NOT NULL DEFAULT 'WARNING',
  title text NOT NULL, detail text NOT NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS alerts_org_date_idx ON alerts(organization_id, created_at);
CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id text REFERENCES users(id),
  action text NOT NULL, detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_org_date_idx ON audit_logs(organization_id, created_at);
