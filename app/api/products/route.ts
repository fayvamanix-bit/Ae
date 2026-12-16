import { NextResponse } from "next/server";
import { createProduct } from "@/lib/data";
import { fail, requireAdmin } from "@/lib/api";
import { parseMoneyToCents } from "@/lib/calc";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const b = await req.json();
    await createProduct({
      shopId: String(b.shopId ?? ""),
      name: String(b.name ?? ""),
      category: String(b.category ?? "Général"),
      costCents: parseMoneyToCents(b.cost ?? 0),
      priceCents: parseMoneyToCents(b.price ?? 0),
      stock: Math.max(0, Math.floor(Number(b.stock ?? 0))),
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
