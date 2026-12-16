import { randomUUID } from "node:crypto";
import { Client } from "pg";

async function main() {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("Définissez DIRECT_URL ou DATABASE_URL (voir .env.example).");
    process.exit(1);
  }
  const client = new Client({
    connectionString: url,
    ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
  });
  await client.connect();
  const existing = await client.query("SELECT id FROM organizations LIMIT 1");
  if (existing.rowCount) {
    console.log("Une organisation existe déjà — seed ignoré.");
    await client.end();
    return;
  }
  const orgId = randomUUID(), shopId = randomUUID();
  await client.query("INSERT INTO organizations (id, name, plan) VALUES ($1,$2,'FREE')", [orgId, "Mon entreprise"]);
  await client.query(
    "INSERT INTO shops (id, organization_id, name, city) VALUES ($1,$2,$3,$4)",
    [shopId, orgId, "Boutique principale", "Lubumbashi"],
  );
  const products: [string, string, number, number, number, number][] = [
    ["Huile végétale 1 L", "Alimentation", 180, 250, 42, 10],
    ["Riz 5 kg", "Alimentation", 420, 550, 18, 5],
    ["Savon ménager", "Hygiène", 40, 75, 30, 10],
  ];
  for (const [name, category, cost, price, stock, low] of products) {
    await client.query(
      `INSERT INTO products (id, organization_id, shop_id, name, category, cost_cents, price_cents, stock, low_stock_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [randomUUID(), orgId, shopId, name, category, cost, price, stock, low],
    );
  }
  await client.query(
    "INSERT INTO audit_logs (id, organization_id, action, detail) VALUES ($1,$2,'SEED',$3)",
    [randomUUID(), orgId, "Boutique principale et produits de départ créés."],
  );
  await client.end();
  console.log("Seed terminé : organisation, boutique et 3 produits.");
}

main().catch((e) => { console.error(e); process.exit(1); });
