"use client";

import * as React from "react";
import QRCode from "qrcode";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QrModal({
  value,
  title,
  onClose,
}: {
  value: string;
  title: string;
  onClose: () => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, value, { width: 240, margin: 1, color: { dark: "#181b24" } });
    }
  }, [value]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-6">
      <div className="card w-full max-w-xs animate-fade-up p-6 text-center">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-sm font-medium text-ink-900">{title}</h3>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        <canvas ref={canvasRef} className="mx-auto rounded-lg" />
        <p className="mt-3 break-all font-mono text-[10px] text-ink-400">{value}</p>
        <Button variant="outline" className="mt-4 w-full" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
