"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Copy, Share2, ExternalLink, ArrowRight } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { encodePaymentUri } from "@/lib/qr";
import { explorerAddressUrl } from "@/lib/chain";
import { useRouter } from "next/navigation";

export default function ReceivePage() {
  const { wallet } = useWallet();
  const router = useRouter();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [requestAmount, setRequestAmount] = React.useState("");

  const uri = React.useMemo(() => {
    if (!wallet) return "";
    return encodePaymentUri({ address: wallet.address, amount: requestAmount || undefined });
  }, [wallet, requestAmount]);

  React.useEffect(() => {
    if (canvasRef.current && uri) {
      QRCode.toCanvas(canvasRef.current, uri, { width: 220, margin: 1, color: { dark: "#181b24" } });
    }
  }, [uri]);

  if (!wallet) return null;

  async function copyAddress() {
    await navigator.clipboard.writeText(wallet!.address);
    toast({ title: "Address copied", variant: "success" });
  }

  async function shareAddress() {
    const shareData = {
      title: "Pay me on ArcGuard",
      text: `Send me USDC on Arc Testnet: ${wallet!.address}`,
      url: uri,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // user cancelled the native share sheet — nothing to do
      }
    } else {
      await navigator.clipboard.writeText(wallet!.address);
      toast({ title: "Sharing isn't supported here — address copied instead", variant: "default" });
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Receive USDC</h1>
        <p className="mt-1 text-sm text-ink-500">
          Share your address or QR code so someone can send you USDC on Arc Testnet.
        </p>
      </div>

      <div className="card space-y-5 p-6 text-center">
        <canvas ref={canvasRef} className="mx-auto rounded-xl" />

        <div>
          <p className="text-xs text-ink-400">Your wallet address</p>
          <p className="mt-1 break-all font-mono text-sm text-ink-800">{wallet.address}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={copyAddress}>
            <Copy className="h-4 w-4" /> Copy address
          </Button>
          <Button variant="outline" onClick={shareAddress}>
            <Share2 className="h-4 w-4" /> Share address
          </Button>
        </div>

        <a
          href={explorerAddressUrl(wallet.address)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1 text-xs text-arc-600 hover:underline"
        >
          View on Arc Testnet explorer <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="card space-y-3 p-6">
        <div>
          <Label>Request a specific amount (optional)</Label>
          <Input
            value={requestAmount}
            onChange={(e) => setRequestAmount(e.target.value)}
            placeholder="0.00"
            inputMode="decimal"
          />
          <p className="mt-1.5 text-xs text-ink-400">
            Adding an amount encodes it into the QR code, so whoever scans it gets your address and the
            amount pre-filled on their Send screen.
          </p>
        </div>
      </div>

      <button
        onClick={() => router.push("/dashboard/send")}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50"
      >
        Go to Send instead <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
