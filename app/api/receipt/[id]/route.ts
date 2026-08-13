import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getRequestById } from "@/lib/repo";
import { ARC_TESTNET, explorerTxUrl } from "@/lib/chain";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = getRequestById(Number(id));

  if (!record) {
    return NextResponse.json({ error: "request not found" }, { status: 404 });
  }
  if (record.status !== "accepted") {
    return NextResponse.json({ error: "receipts are only available for completed payments" }, {
      status: 400,
    });
  }

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 421.89]); // A5 landscape-ish receipt
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.09, 0.1, 0.13);
  const muted = rgb(0.42, 0.46, 0.55);
  const accent = rgb(0.13, 0.66, 0.53);

  let y = 360;
  page.drawText("ArcGuard", { x: 40, y, size: 20, font: bold, color: accent });
  page.drawText("Payment Receipt", { x: 40, y: y - 22, size: 12, font, color: muted });

  page.drawText(`$${record.amount} USDC`, {
    x: 40,
    y: y - 70,
    size: 30,
    font: bold,
    color: ink,
  });
  page.drawText("Payment completed on Arc Testnet", {
    x: 40,
    y: y - 90,
    size: 10,
    font,
    color: muted,
  });

  const rows: [string, string][] = [
    ["Sender", record.senderAddress],
    ["Recipient", record.recipientAddress],
    ["Note", record.note || "—"],
    ["Created", new Date(record.createdAt).toUTCString()],
    ["Transaction hash", record.txHashResolve || record.txHashCreate || "—"],
    ["Network", ARC_TESTNET.name],
  ];

  let rowY = y - 130;
  for (const [label, value] of rows) {
    page.drawText(label.toUpperCase(), { x: 40, y: rowY, size: 8, font: bold, color: muted });
    page.drawText(value, { x: 180, y: rowY, size: 10, font, color: ink });
    rowY -= 24;
  }

  if (record.txHashResolve) {
    page.drawText("Explorer link:", { x: 40, y: 40, size: 9, font: bold, color: muted });
    page.drawText(explorerTxUrl(record.txHashResolve), {
      x: 120,
      y: 40,
      size: 9,
      font,
      color: accent,
    });
  }

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="arcguard-receipt-${record.id}.pdf"`,
    },
  });
}
