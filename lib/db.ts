import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

const g = globalThis as unknown as { pool?: Pool; db?: NodePgDatabase<typeof schema> };

export const hasDatabase = Boolean(process.env.DATABASE_URL);

export function getDb(): NodePgDatabase<typeof schema> {
  if (!g.db) {
    g.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Neon/Supabase exigent TLS ; les bases locales de développement, non.
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")
        ? undefined
        : { rejectUnauthorized: false },
      max: 5,
    });
    g.db = drizzle(g.pool, { schema });
  }
  return g.db;
}
