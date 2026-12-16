import { NextResponse } from "next/server";
import { createExpense } from "@/lib/data";
import { fail, requireAdmin } from "@/lib/api";
import { parseMoneyToCents } from "@/lib/calc";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const b = await req.json();
    await createExpense({
      shopId: String(b.shopId ?? ""),
      label: String(b.label ?? ""),
      category: String(b.category ?? "Divers"),
      amountCents: parseMoneyToCents(b.amount ?? 0),
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
