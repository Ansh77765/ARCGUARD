"use client";

import * as React from "react";
import { Moon, Sun, Download, ExternalLink, Copy, ShieldCheck, Info } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useTheme } from "@/hooks/useTheme";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { ARC_TESTNET, explorerAddressUrl } from "@/lib/chain";
import type { PaymentRequestRecord } from "@/lib/types";

export default function SettingsPage() {
  const { wallet, balance } = useWallet();
  const { theme, toggleTheme } = useTheme();
  const [exporting, setExporting] = React.useState(false);

  if (!wallet) return null;

  async function exportCsv() {
    setExporting(true);
    try {
      const all: PaymentRequestRecord[] = [];
      let page = 1;
      const pageSize = 100;
      // Page through every transaction for this wallet — history can outgrow a single request.
      while (true) {
        const res = await fetch(
          `/api/requests?address=${wallet!.address}&pageSize=${pageSize}&page=${page}`
        ).then((r) => r.json());
        all.push(...(res.items ?? []));
        if (all.length >= (res.total ?? 0) || (res.items ?? []).length === 0) break;
        page += 1;
      }

      const header = [
        "Date",
        "Direction",
        "Counterparty",
        "Amount (USDC)",
        "Payment Type",
        "Category",
        "Status",
        "Transaction Hash",
        "Gas Fee (ARC)",
        "Note",
      ];
      const rows = all.map((r) => {
        const isSender = r.senderAddress.toLowerCase() === wallet!.address.toLowerCase();
        return [
          r.createdAt,
          isSender ? "Sent" : "Received",
          isSender ? r.recipientAddress : r.senderAddress,
          r.amount,
          r.paymentType,
          r.category ?? "",
          r.status,
          r.txHashResolve || r.txHashCreate || "",
          r.gasFee ?? "",
          (r.note ?? "").replace(/[\r\n,]/g, " "),
        ];
      });

      const csv = [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `arcguard-history-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast({ title: "Export ready", description: `${all.length} transactions`, variant: "success" });
    } catch {
      toast({ title: "Export failed", variant: "error" });
    } finally {
      setExporting(false);
    }
  }

  function copyAddress() {
    navigator.clipboard.writeText(wallet!.address);
    toast({ title: "Address copied", variant: "success" });
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Settings</h1>
        <p className="mt-1 text-sm text-ink-500">Preferences, wallet details, and data export.</p>
      </div>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-ink-700">Appearance</h2>
        <div className="flex items-center justify-between rounded-xl bg-ink-50 p-3">
          <div className="flex items-center gap-2 text-sm text-ink-800">
            {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {theme === "dark" ? "Dark mode" : "Light mode"}
          </div>
          <button
            onClick={toggleTheme}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
              theme === "dark" ? "bg-ink-900" : "bg-ink-200"
            }`}
            aria-label="Toggle dark mode"
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                theme === "dark" ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-ink-700">Connected wallet</h2>
        <div className="space-y-2 rounded-xl bg-ink-50 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Address</span>
            <button
              onClick={copyAddress}
              className="flex items-center gap-1 font-mono text-xs text-ink-800 hover:text-arc-600"
            >
              {wallet.address.slice(0, 8)}…{wallet.address.slice(-6)} <Copy className="h-3 w-3" />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Balance</span>
            <span className="font-tabular text-ink-800">{balance ?? "—"} USDC</span>
          </div>
          <a
            href={explorerAddressUrl(wallet.address)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-end gap-1 pt-1 text-xs text-arc-600 hover:underline"
          >
            View on explorer <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-ink-700">Network</h2>
        <div className="space-y-2 rounded-xl bg-ink-50 p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Network</span>
            <span className="text-ink-800">{ARC_TESTNET.name}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Chain ID</span>
            <span className="font-mono text-xs text-ink-800">{ARC_TESTNET.chainId}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Native gas token</span>
            <span className="text-ink-800">{ARC_TESTNET.nativeCurrency.symbol}</span>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-ink-700">Data</h2>
        <Button variant="outline" className="w-full" loading={exporting} onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export transaction history (CSV)
        </Button>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-medium text-ink-700">
          <Info className="h-3.5 w-3.5" /> About ArcGuard
        </h2>
        <div className="flex items-center gap-2 text-ink-500">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-900">
            <ShieldCheck className="h-4 w-4 text-arc-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-ink-900">ArcGuard</p>
            <p className="text-xs text-ink-400">v1.0.0 · Built for Arc Testnet</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-ink-500">
          ArcGuard is a USDC payments app for Arc Testnet. Send instantly, or use Protected Transfer to
          escrow funds on-chain until your recipient explicitly accepts. Your wallet key is generated and
          encrypted locally in this browser — it's never sent to a server.
        </p>
      </section>
    </div>
  );
}

function csvEscape(value: string) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
