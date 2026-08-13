"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowDownLeft, Clock, Copy, ExternalLink, QrCode, Zap } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { shortAddress, explorerAddressUrl, ARC_TESTNET } from "@/lib/chain";
import { StatusBadge, PaymentTypeBadge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/CategoryPicker";
import { toast } from "@/components/ui/use-toast";
import type { PaymentRequestRecord } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";

interface Stats {
  pendingCount: number;
  totalSent: number;
  totalReceived: number;
  categoryBreakdown: { category: string; total: number }[];
}

export default function DashboardPage() {
  const { wallet, balance, refreshBalance } = useWallet();
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [recent, setRecent] = React.useState<PaymentRequestRecord[]>([]);

  React.useEffect(() => {
    if (!wallet) return;
    fetch(`/api/requests?address=${wallet.address}&pageSize=5&stats=1`)
      .then((r) => r.json())
      .then((d) => {
        setStats(d.stats);
        setRecent(d.items ?? []);
      });
  }, [wallet]);

  if (!wallet) return null;

  return (
    <div className="space-y-6">
      <div className="card grid gap-6 p-6 sm:grid-cols-[1.3fr_1fr]">
        <div>
          <p className="text-sm text-ink-500">USDC Balance · {ARC_TESTNET.name}</p>
          <p className="mt-1 font-display text-4xl font-semibold tabular-nums text-ink-900">
            {balance ?? "—"} <span className="text-lg text-ink-400">USDC</span>
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(wallet.address);
                toast({ title: "Address copied", variant: "success" });
              }}
              className="flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1 font-mono text-xs text-ink-600 hover:bg-ink-50"
            >
              {shortAddress(wallet.address, 6)} <Copy className="h-3 w-3" />
            </button>
            <a
              href={explorerAddressUrl(wallet.address)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs text-arc-600 hover:underline"
            >
              View on explorer <ExternalLink className="h-3 w-3" />
            </a>
            <button onClick={refreshBalance} className="ml-auto text-xs text-ink-400 hover:text-ink-600">
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-center gap-2 border-t border-ink-100 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
          <Link href="/dashboard/send">
            <div className="flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-800">
              <Zap className="h-4 w-4" /> Send USDC
            </div>
          </Link>
          <Link href="/dashboard/receive">
            <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">
              <QrCode className="h-4 w-4" /> Receive
            </div>
          </Link>
          <Link href="/dashboard/requests">
            <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">
              <ArrowDownLeft className="h-4 w-4" /> Review incoming requests
            </div>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Pending" value={stats?.pendingCount ?? "—"} icon={Clock} tone="amber" />
        <StatCard
          label="Total sent"
          value={stats ? `$${stats.totalSent.toFixed(2)}` : "—"}
          icon={ArrowUpRight}
          tone="ink"
        />
        <StatCard
          label="Total received"
          value={stats ? `$${stats.totalReceived.toFixed(2)}` : "—"}
          icon={ArrowDownLeft}
          tone="arc"
        />
        <StatCard label="Network" value="Arc Testnet" icon={ExternalLink} tone="ink" />
      </div>

      {stats && stats.categoryBreakdown.length > 0 && (
        <div className="card p-6">
          <h2 className="mb-4 font-display text-base font-medium text-ink-900">Spending by category</h2>
          <div className="space-y-3">
            {(() => {
              const max = Math.max(...stats.categoryBreakdown.map((c) => c.total), 1);
              return stats.categoryBreakdown.map((c) => (
                <div key={c.category} className="flex items-center gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-50">
                    <CategoryIcon category={c.category} className="h-3.5 w-3.5 text-ink-500" />
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-ink-600">{CATEGORY_LABELS[c.category] ?? c.category}</span>
                      <span className="font-tabular font-medium text-ink-900">${c.total.toFixed(2)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink-50">
                      <div
                        className="h-full rounded-full bg-arc-500"
                        style={{ width: `${Math.max(4, (c.total / max) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      )}

      <div className="card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-medium text-ink-900">Recent activity</h2>
          <Link href="/dashboard/history" className="text-sm text-arc-600 hover:underline">
            View all
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-400">
            No activity yet — send your first secure payment request.
          </p>
        ) : (
          <div className="divide-y divide-ink-100">
            {recent.map((r) => {
              const isSender = r.senderAddress.toLowerCase() === wallet.address.toLowerCase();
              return (
                <Link
                  key={r.id}
                  href={`/dashboard/tx/${r.id}`}
                  className="flex items-center justify-between py-3 hover:bg-ink-50/50"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        isSender ? "bg-ink-100" : "bg-arc-50"
                      }`}
                    >
                      {isSender ? (
                        <ArrowUpRight className="h-4 w-4 text-ink-500" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4 text-arc-600" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-ink-900">
                        {isSender ? "To " : "From "}
                        <span className="font-mono">
                          {shortAddress(isSender ? r.recipientAddress : r.senderAddress)}
                        </span>
                      </p>
                      <p className="text-xs text-ink-400">{r.note || "No note"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-tabular text-sm font-medium text-ink-900">${r.amount}</span>
                    <PaymentTypeBadge type={r.paymentType} />
                    <StatusBadge status={r.status} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  tone: "amber" | "ink" | "arc";
}) {
  const tones = {
    amber: "bg-amber-50 text-amber-600",
    ink: "bg-ink-100 text-ink-600",
    arc: "bg-arc-50 text-arc-600",
  };
  return (
    <div className="card p-4">
      <div className={`mb-3 flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-xs text-ink-400">{label}</p>
      <p className="mt-0.5 font-display text-lg font-semibold text-ink-900">{value}</p>
    </div>
  );
}
