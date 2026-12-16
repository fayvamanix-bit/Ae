import { NextResponse } from "next/server";
import { getState } from "@/lib/data";
import { fail } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getState());
  } catch (err) {
    return fail(err);
  }
}
