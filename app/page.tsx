"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, Wallet as WalletIcon, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createWallet, importWallet } from "@/lib/wallet";
import { toast } from "@/components/ui/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { cn } from "@/lib/utils";

type Mode = "create" | "import";

const LIFECYCLE = [
  {
    step: "01",
    title: "Request created",
    body: "USDC is escrowed in the contract the moment you send a request — not when it's accepted.",
  },
  {
    step: "02",
    title: "Recipient reviews",
    body: "They see the amount and note, then accept, reject, or let it run out the clock.",
  },
  {
    step: "03",
    title: "Settled on-chain",
    body: "Funds release only on accept. Reject, cancel, or expiry all return the money to you.",
  },
] as const;

export default function WelcomePage() {
  const router = useRouter();
  const { setActive } = useWallet();
  const [mode, setMode] = React.useState<Mode>("create");
  const [passphrase, setPassphrase] = React.useState("");
  const [confirmPassphrase, setConfirmPassphrase] = React.useState("");
  const [secret, setSecret] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function registerWallet(address: string) {
    await fetch("/api/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address }),
    });
  }

  async function handleCreate() {
    setError(null);
    if (passphrase.length < 8) return setError("Use at least 8 characters for your passphrase.");
    if (passphrase !== confirmPassphrase) return setError("Passphrases don't match.");

    setBusy(true);
    try {
      const w = await createWallet(passphrase);
      await registerWallet(w.address);
      setActive(w.address);
      toast({ title: "Wallet created", description: w.address, variant: "success" });
      router.push("/dashboard");
    } catch (e: any) {
      setError(e.message ?? "Could not create wallet");
    } finally {
      setBusy(false);
    }
  }

  async function handleImport() {
    setError(null);
    if (!secret.trim()) return setError("Paste a private key or recovery phrase.");
    if (passphrase.length < 8) return setError("Use at least 8 characters for your passphrase.");
    if (passphrase !== confirmPassphrase) return setError("Passphrases don't match.");

    setBusy(true);
    try {
      const w = await importWallet(secret, passphrase);
      await registerWallet(w.address);
      setActive(w.address);
      toast({ title: "Wallet imported", description: w.address, variant: "success" });
      router.push("/dashboard");
    } catch (e: any) {
      setError(e.message ?? "Could not import wallet — check the key/phrase and try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* ── Left: what ArcGuard is, told through the escrow lifecycle ───── */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-ink-900 px-8 py-10 sm:px-12 lg:px-14 lg:py-14">
        <div className="pointer-events-none absolute inset-0 opacity-60">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-arc-500/10 blur-3xl" />
        </div>

        <div className="relative flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
            <ShieldCheck className="h-4 w-4 text-arc-400" />
          </div>
          <span className="font-display text-base font-semibold text-white">ArcGuard</span>
        </div>

        <div className="relative mt-12 max-w-md lg:mt-0">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-arc-400">
            Arc Testnet · USDC escrow
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.15] tracking-tight text-white sm:text-4xl">
            Payments that wait for a yes.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-300">
            Send USDC through a request your recipient has to explicitly accept.
            Nothing moves until they say so — and if they don't, you get it back.
          </p>
        </div>

        <ol className="relative mt-10 space-y-0 lg:mt-14">
          {LIFECYCLE.map((item, i) => (
            <li key={item.step} className="flex gap-4">
              <div className="flex flex-col items-center">
                <span className="font-mono text-[11px] text-arc-400">{item.step}</span>
                {i < LIFECYCLE.length - 1 && (
                  <span className="mt-1.5 w-px flex-1 border-l border-dashed border-white/15" />
                )}
              </div>
              <div className={cn("pb-6", i === LIFECYCLE.length - 1 && "pb-0")}>
                <p className="text-sm font-medium text-white">{item.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-400">{item.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="relative mt-10 text-xs text-ink-500 lg:mt-14">
          Built for the Circle Stablecoin Commerce Stack Challenge. Testnet funds only.
        </p>
      </section>

      {/* ── Right: the actual wallet action ──────────────────────────── */}
      <section className="flex items-center justify-center bg-surface px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-400">
            Get started
          </p>
          <h2 className="mt-1.5 font-display text-xl font-semibold text-ink-900">
            {mode === "create" ? "Create your wallet" : "Import your wallet"}
          </h2>

          <div className="mt-5 inline-flex rounded-xl border border-ink-200 bg-white p-1">
            <button
              onClick={() => switchMode("create")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                mode === "create" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-800"
              )}
            >
              <WalletIcon className="h-3.5 w-3.5" />
              New wallet
            </button>
            <button
              onClick={() => switchMode("import")}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                mode === "import" ? "bg-ink-900 text-white" : "text-ink-500 hover:text-ink-800"
              )}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Import existing
            </button>
          </div>

          <div className="card mt-5 space-y-4 p-6">
            {mode === "import" && (
              <div>
                <Label>Private key or recovery phrase</Label>
                <Input
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="0x… or 12-word phrase"
                  type="password"
                />
              </div>
            )}

            <div>
              <Label>{mode === "create" ? "Set a passphrase" : "New local passphrase"}</Label>
              <Input
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                type="password"
                placeholder="At least 8 characters"
              />
              <p className="mt-1.5 text-xs text-ink-400">
                Encrypts your key on this device. It never leaves your browser.
              </p>
            </div>

            <div>
              <Label>Confirm passphrase</Label>
              <Input
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                type="password"
              />
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <Button
              className="w-full"
              size="lg"
              loading={busy}
              onClick={mode === "create" ? handleCreate : handleImport}
            >
              {mode === "create" ? "Create wallet" : "Import wallet"}
            </Button>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-400">
            <Lock className="h-3 w-3 shrink-0" />
            No email, no password to remember. Your wallet is your identity.
          </p>
        </div>
      </section>
    </main>
  );
}
