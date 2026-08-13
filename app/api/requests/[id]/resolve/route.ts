import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateRequestStatus, getRequestByOnChainId } from "@/lib/repo";

const schema = z.object({
  status: z.enum(["accepted", "rejected", "cancelled", "expired"]),
  txHashResolve: z.string(),
  gasFee: z.string().nullable().optional(),
});

/**
 * `id` here is the ON-CHAIN request id (ArcGuardPayments assigns these
 * sequentially starting at 1), not the local DB row id, so the client can
 * call this immediately after a contract call returns without an extra
 * round trip to look up the DB row.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const onChainId = Number(id);
  if (!Number.isInteger(onChainId) || onChainId <= 0) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = getRequestByOnChainId(onChainId);
  if (!existing) {
    return NextResponse.json({ error: "request not found in local mirror" }, { status: 404 });
  }

  updateRequestStatus(onChainId, parsed.data.status, parsed.data.txHashResolve, parsed.data.gasFee ?? null);
  return NextResponse.json({ request: getRequestByOnChainId(onChainId) });
}
