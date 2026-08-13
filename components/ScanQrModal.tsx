"use client";

import * as React from "react";
import jsQR from "jsqr";
import { X, Camera, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { decodePaymentUri } from "@/lib/qr";
import { isValidAddress } from "@/lib/wallet";

export interface ScannedPayment {
  address: string;
  amount?: string;
  note?: string;
}

/**
 * Scans a QR code via the device camera (using jsQR against live video
 * frames) and parses ArcGuard's `arcguard:` payment URI, auto-filling the
 * recipient address (and amount, if the code carries one). Falls back to a
 * manual paste field for devices/browsers without camera access.
 */
export function ScanQrModal({
  onScanned,
  onClose,
}: {
  onScanned: (result: ScannedPayment) => void;
  onClose: () => void;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const [mode, setMode] = React.useState<"camera" | "manual">("camera");
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [manualValue, setManualValue] = React.useState("");
  const [manualError, setManualError] = React.useState<string | null>(null);

  const stopCamera = React.useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  function handleDecoded(raw: string) {
    const parsed = decodePaymentUri(raw);
    if (parsed && isValidAddress(parsed.address)) {
      stopCamera();
      onScanned(parsed);
      return;
    }
    // Not our URI scheme, but might still just be a plain wallet address.
    if (isValidAddress(raw.trim())) {
      stopCamera();
      onScanned({ address: raw.trim() });
    }
  }

  React.useEffect(() => {
    if (mode !== "camera") return;
    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        tick();
      } catch (e: any) {
        setCameraError(
          e?.name === "NotAllowedError"
            ? "Camera access was denied. Enable it in your browser settings, or paste the code manually."
            : "Couldn't access a camera on this device. Paste the code manually instead."
        );
        setMode("manual");
      }
    }

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code?.data) {
            handleDecoded(code.data);
            return;
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  function applyManual() {
    setManualError(null);
    const parsed = decodePaymentUri(manualValue) ?? (isValidAddress(manualValue.trim()) ? { address: manualValue.trim() } : null);
    if (!parsed) {
      setManualError("That doesn't look like an ArcGuard payment code or wallet address.");
      return;
    }
    onScanned(parsed);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-6">
      <div className="card w-full max-w-sm animate-fade-up overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 p-4">
          <h3 className="font-display text-sm font-medium text-ink-900">Scan QR to pay</h3>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-ink-400 hover:text-ink-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === "camera" ? (
          <div className="relative aspect-square bg-ink-950">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-arc-400/70" />
            {cameraError && (
              <div className="absolute inset-0 flex items-center justify-center bg-ink-950/90 p-4 text-center text-xs text-white">
                {cameraError}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 p-4">
            <p className="text-xs text-ink-500">
              Paste an <span className="font-mono">arcguard:</span> code or wallet address.
            </p>
            <Input
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder="arcguard:0x...?amount=25 or 0x..."
              className="font-mono text-xs"
              autoFocus
            />
            {manualError && <p className="text-xs text-red-600">{manualError}</p>}
            <Button className="w-full" onClick={applyManual}>
              Use this code
            </Button>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 border-t border-ink-100 p-3">
          <button
            onClick={() => {
              setCameraError(null);
              setMode("camera");
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              mode === "camera" ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
            }`}
          >
            <Camera className="h-3.5 w-3.5" /> Camera
          </button>
          <button
            onClick={() => {
              stopCamera();
              setMode("manual");
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              mode === "manual" ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-50"
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" /> Enter manually
          </button>
        </div>
      </div>
    </div>
  );
}
