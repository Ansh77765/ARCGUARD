"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useWallet } from "@/hooks/useWallet";

export function UnlockModal({
  onUnlocked,
  onCancel,
}: {
  onUnlocked: () => void;
  onCancel: () => void;
}) {
  const { unlock } = useWallet();
  const [passphrase, setPassphrase] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function handleUnlock() {
    setBusy(true);
    setError(null);
    try {
      await unlock(passphrase);
      onUnlocked();
    } catch {
      setError("Incorrect passphrase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-6">
      <div className="card w-full max-w-xs animate-fade-up p-6">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900">
            <Lock className="h-3.5 w-3.5 text-arc-400" />
          </div>
          <h3 className="font-display text-sm font-medium text-ink-900">Confirm passphrase</h3>
        </div>
        <p className="mb-3 text-xs text-ink-500">
          Unlock your wallet to sign this transaction on Arc Testnet.
        </p>
        <Label>Passphrase</Label>
        <Input
          type="password"
          autoFocus
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleUnlock()}
        />
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} onClick={handleUnlock}>
            Unlock
          </Button>
        </div>
      </div>
    </div>
  );
}
