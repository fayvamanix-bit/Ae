import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

async function main() {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error("Définissez DIRECT_URL ou DATABASE_URL (voir .env.example).");
    process.exit(1);
  }
  const sql = readFileSync(join(process.cwd(), "db", "init.sql"), "utf8");
  const client = new Client({
    connectionString: url,
    ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
  });
  await client.connect();
  await client.query(sql);
  await client.end();
  console.log("Tables ShopManager créées (ou déjà présentes).");
}

main().catch((e) => { console.error(e); process.exit(1); });
