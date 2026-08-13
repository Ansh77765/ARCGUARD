import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listRequests, recordPaymentRequest, dashboardStats } from "@/lib/repo";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");
  if (!address) {
    return NextResponse.json({ error: "address is required" }, { status: 400 });
  }

  const direction = (searchParams.get("direction") as any) ?? "all";
  const status = (searchParams.get("status") as any) ?? "all";
  const paymentType = (searchParams.get("paymentType") as any) ?? "all";
  const category = (searchParams.get("category") as any) ?? "all";
  const search = searchParams.get("search") ?? undefined;
  const dateFrom = searchParams.get("dateFrom") ?? undefined;
  const dateTo = searchParams.get("dateTo") ?? undefined;
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");
  const includeStats = searchParams.get("stats") === "1";

  const result = listRequests({
    address,
    direction,
    status,
    paymentType,
    category,
    search,
    dateFrom,
    dateTo,
    page,
    pageSize,
  });

  return NextResponse.json({
    ...result,
    stats: includeStats ? dashboardStats(address) : undefined,
  });
}

const createSchema = z.object({
  onChainId: z.number().int().positive().nullable().optional(),
  senderAddress: z.string().length(42),
  recipientAddress: z.string().length(42),
  amount: z.string(),
  note: z.string().max(280).nullable().optional(),
  category: z.string().nullable().optional(),
  paymentType: z.enum(["protected", "instant"]).default("protected"),
  status: z.enum(["pending", "accepted", "rejected", "cancelled", "expired"]).default("pending"),
  expiresAt: z.string(), // ISO timestamp computed client-side from the tx receipt
  txHashCreate: z.string(),
  txHashResolve: z.string().nullable().optional(),
  gasFee: z.string().nullable().optional(),
});

/**
 * The blockchain transaction is what actually moves funds — this endpoint
 * only mirrors a confirmed on-chain event into the local DB so list/search/
 * pagination/dashboard stats are fast. It never accepts unconfirmed data:
 * the client calls this only after the relevant transaction has been mined
 * — `createPaymentRequest` for a Protected Transfer, or the plain USDC
 * `transfer` for an Instant Transfer (which is recorded already `accepted`
 * since there's nothing left to accept).
 */
export async function POST(req: NextRequest) {
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const record = recordPaymentRequest({
    ...parsed.data,
    onChainId: parsed.data.onChainId ?? null,
    note: parsed.data.note ?? null,
    category: parsed.data.category ?? null,
    txHashResolve: parsed.data.txHashResolve ?? null,
    gasFee: parsed.data.gasFee ?? null,
  });
  return NextResponse.json({ request: record });
}
