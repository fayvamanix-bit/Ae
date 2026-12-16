import { NextResponse } from "next/server";
import { createSale } from "@/lib/data";
import { fail, requireAdmin } from "@/lib/api";
import { parseMoneyToCents } from "@/lib/calc";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const b = await req.json();
    const items = Array.isArray(b.items)
      ? b.items.map((i: { productId?: unknown; quantity?: unknown }) => ({
          productId: String(i.productId ?? ""),
          quantity: Math.max(1, Math.floor(Number(i.quantity ?? 1))),
        }))
      : [];
    const result = await createSale({
      shopId: String(b.shopId ?? ""),
      items,
      discountCents: parseMoneyToCents(b.discount ?? 0),
      paidCents: parseMoneyToCents(b.paid ?? 0),
      method: String(b.method ?? "CASH"),
    });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
