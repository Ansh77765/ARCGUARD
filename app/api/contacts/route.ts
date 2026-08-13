import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listContacts, addContact, deleteContact, setContactFavorite, recentUnsavedCounterparties } from "@/lib/repo";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const address = searchParams.get("address");
  if (!address) return NextResponse.json({ error: "address is required" }, { status: 400 });
  const recent = recentUnsavedCounterparties(address);
  return NextResponse.json({ contacts: listContacts(address), recent });
}

const postSchema = z.object({
  ownerAddress: z.string().length(42),
  label: z.string().min(1).max(60),
  address: z.string().length(42),
});

export async function POST(req: NextRequest) {
  const parsed = postSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const contact = addContact(parsed.data.ownerAddress, parsed.data.label, parsed.data.address);
  return NextResponse.json({ contact });
}

const favoriteSchema = z.object({
  ownerAddress: z.string().length(42),
  id: z.number().int().positive(),
  isFavorite: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  const parsed = favoriteSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  setContactFavorite(parsed.data.ownerAddress, parsed.data.id, parsed.data.isFavorite);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ownerAddress = searchParams.get("address");
  const id = Number(searchParams.get("id"));
  if (!ownerAddress || !id) {
    return NextResponse.json({ error: "address and id are required" }, { status: 400 });
  }
  deleteContact(ownerAddress, id);
  return NextResponse.json({ ok: true });
}
