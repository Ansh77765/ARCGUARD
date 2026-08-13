import { NextRequest, NextResponse } from "next/server";
import { getRequestById } from "@/lib/repo";

/** `id` here is the local DB row id — used by the transaction details page. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = getRequestById(Number(id));
  if (!record) {
    return NextResponse.json({ error: "request not found" }, { status: 404 });
  }
  return NextResponse.json({ request: record });
}
