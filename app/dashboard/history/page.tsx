"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Download, ExternalLink, ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge, PaymentTypeBadge } from "@/components/ui/badge";
import { shortAddress, explorerTxUrl } from "@/lib/chain";
import type { PaymentRequestRecord, RequestStatus, PaymentType } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";
import { format } from "date-fns";

const STATUS_FILTERS: { value: RequestStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
];

const TYPE_FILTERS: { value: PaymentType | "all"; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "instant", label: "Instant" },
  { value: "protected", label: "Protected" },
];

const PAGE_SIZE = 8;

export default function HistoryPage() {
  const { wallet } = useWallet();
  const [items, setItems] = React.useState<PaymentRequestRecord[]>([]);
  const [total, setTotal] = React.useState(0);
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<RequestStatus | "all">("all");
  const [paymentType, setPaymentType] = React.useState<PaymentType | "all">("all");
  const [category, setCategory] = React.useState<string>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [showMoreFilters, setShowMoreFilters] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!wallet) return;
    setLoading(true);
    const params = new URLSearchParams({
      address: wallet.address,
      status,
      paymentType,
      category,
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (search) params.set("search", search);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", `${dateTo} 23:59:59`);

    fetch(`/api/requests?${params}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items ?? []);
        setTotal(d.total ?? 0);
      })
      .finally(() => setLoading(false));
  }, [wallet, search, status, paymentType, category, dateFrom, dateTo, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeExtraFilters = [paymentType !== "all", category !== "all", !!dateFrom, !!dateTo].filter(
    Boolean
  ).length;

  function resetFilters() {
    setPaymentType("all");
    setCategory("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  if (!wallet) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Transaction history</h1>
        <p className="mt-1 text-sm text-ink-500">
          Every transfer you've sent or received, on Arc Testnet.
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by wallet address, tx hash, or note"
              className="pl-9"
            />
          </div>
          <button
            onClick={() => setShowMoreFilters((v) => !v)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
              activeExtraFilters > 0
                ? "border-ink-900 bg-ink-900 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
            {activeExtraFilters > 0 && <span>({activeExtraFilters})</span>}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => {
                setStatus(f.value);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                status === f.value
                  ? "border-ink-900 bg-ink-900 text-white"
                  : "border-ink-200 bg-white text-ink-500 hover:bg-ink-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {showMoreFilters && (
          <div className="card grid gap-4 p-4 sm:grid-cols-2">
            <div>
              <Label>Payment type</Label>
              <div className="flex flex-wrap gap-1.5">
                {TYPE_FILTERS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => {
                      setPaymentType(f.value);
                      setPage(1);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      paymentType === f.value
                        ? "border-ink-900 bg-ink-900 text-white"
                        : "border-ink-200 bg-white text-ink-500 hover:bg-ink-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Category</Label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-lg border border-ink-200 bg-white px-2.5 text-sm text-ink-800"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>From date</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div>
              <Label>To date</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {activeExtraFilters > 0 && (
              <button
                onClick={resetFilters}
                className="flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-800 sm:col-span-2"
              >
                <X className="h-3 w-3" /> Clear extra filters
              </button>
            )}
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-left text-xs text-ink-400">
              <th className="px-4 py-3 font-medium">Counterparty</th>
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-400">
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-400">
                  No transactions match these filters.
                </td>
              </tr>
            ) : (
              items.map((r) => {
                const isSender = r.senderAddress.toLowerCase() === wallet.address.toLowerCase();
                const txHash = r.txHashResolve || r.txHashCreate;
                return (
                  <tr key={r.id} className="border-b border-ink-50 last:border-0 hover:bg-ink-50/50">
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/tx/${r.id}`} className="block">
                        <span className="text-xs text-ink-400">{isSender ? "To" : "From"}</span>{" "}
                        <span className="font-mono text-ink-800">
                          {shortAddress(isSender ? r.recipientAddress : r.senderAddress)}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-tabular font-medium text-ink-900">${r.amount}</td>
                    <td className="px-4 py-3">
                      <PaymentTypeBadge type={r.paymentType} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {format(new Date(r.createdAt), "MMM d, yyyy · HH:mm")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {txHash && (
                          <a
                            href={explorerTxUrl(txHash)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-ink-400 hover:text-ink-700"
                            title="View on explorer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {r.status === "accepted" && (
                          <a
                            href={`/api/receipt/${r.id}`}
                            className="text-ink-400 hover:text-ink-700"
                            title="Download receipt"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <Link
                          href={`/dashboard/tx/${r.id}`}
                          className="text-xs font-medium text-arc-600 hover:underline"
                        >
                          Details
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-ink-500">
          <span>
            Page {page} of {totalPages} · {total} total
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
