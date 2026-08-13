import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { upsertWallet } from "@/lib/repo";

const bodySchema = z.object({
  address: z.string().min(42).max(42),
  label: z.string().optional(),
  provider: z.enum(["ethers", "circle"]).default("ethers"),
});

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { address, label, provider } = parsed.data;
  upsertWallet(address, label, provider);
  return NextResponse.json({ ok: true });
}
