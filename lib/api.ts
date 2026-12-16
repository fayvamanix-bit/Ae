import { NextResponse } from "next/server";

/** Écritures protégées par APP_ADMIN_TOKEN quand il est défini (MVP).
 *  À remplacer par une authentification multi-tenant avant la vente publique. */
export function requireAdmin(req: Request): NextResponse | null {
  const token = process.env.APP_ADMIN_TOKEN;
  if (!token) return null;
  if (req.headers.get("x-admin-token") === token) return null;
  return NextResponse.json({ error: "Jeton administrateur requis ou invalide." }, { status: 401 });
}

export function fail(err: unknown): NextResponse {
  const message = err instanceof Error ? err.message : "Erreur interne.";
  return NextResponse.json({ error: message }, { status: 400 });
}
