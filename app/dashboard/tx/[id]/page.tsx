"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Download, Copy } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { StatusBadge, PaymentTypeBadge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/CategoryPicker";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";
import { explorerTxUrl, ARC_TESTNET } from "@/lib/chain";
import { CATEGORY_LABELS } from "@/lib/types";
import type { PaymentRequestRecord } from "@/lib/types";
import { format } from "date-fns";

export default function TransactionDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { wallet } = useWallet();
  const [record, setRecord] = React.useState<PaymentRequestRecord | null | undefined>(undefined);

  React.useEffect(() => {
    fetch(`/api/requests/${params.id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setRecord(d.request))
      .catch(() => setRecord(null));
  }, [params.id]);

  if (!wallet) return null;

  if (record === undefined) {
    return <div className="py-16 text-center text-sm text-ink-400">Loading…</div>;
  }
  if (record === null) {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <p className="text-sm text-ink-500">That transaction couldn't be found.</p>
        <Button variant="outline" onClick={() => router.push("/dashboard/history")}>
          Back to history
        </Button>
      </div>
    );
  }

  const isSender = record.senderAddress.toLowerCase() === wallet.address.toLowerCase();
  const txHash = record.txHashResolve || record.txHashCreate;
  const canDownloadReceipt = record.status === "accepted";

  function copy(value: string, label: string) {
    navigator.clipboard.writeText(value);
    toast({ title: `${label} copied`, variant: "success" });
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-3 w-3" /> Back
      </button>

      <div className="card space-y-6 p-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-arc-50">
            <CategoryIcon category={record.category} className="h-5 w-5 text-arc-600" />
          </div>
          <p className="font-display text-3xl font-semibold text-ink-900">${record.amount} USDC</p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <StatusBadge status={record.status} />
            <PaymentTypeBadge type={record.paymentType} />
          </div>
        </div>

        <div className="divide-y divide-ink-100 rounded-xl border border-ink-100">
          <DetailRow label="Amount" value={`${record.amount} USDC`} />
          <DetailRow
            label="Sender"
            value={record.senderAddress}
            mono
            onCopy={() => copy(record.senderAddress, "Sender address")}
            highlight={isSender}
          />
          <DetailRow
            label="Receiver"
            value={record.recipientAddress}
            mono
            onCopy={() => copy(record.recipientAddress, "Receiver address")}
            highlight={!isSender}
          />
          <DetailRow
            label="Payment type"
            value={record.paymentType === "instant" ? "Instant Transfer" : "Protected Transfer"}
          />
          <DetailRow label="Status" value={record.status[0].toUpperCase() + record.status.slice(1)} />
          {record.category && (
            <DetailRow label="Category" value={CATEGORY_LABELS[record.category] ?? record.category} />
          )}
          {record.note && <DetailRow label="Note" value={record.note} />}
          <DetailRow
            label="Transaction hash"
            value={txHash ?? "Not yet available"}
            mono
            onCopy={txHash ? () => copy(txHash, "Transaction hash") : undefined}
          />
          <DetailRow label="Gas fee" value={record.gasFee ? `${Number(record.gasFee).toFixed(6)} ARC` : "—"} />
          <DetailRow label="Timestamp" value={format(new Date(record.createdAt), "MMM d, yyyy · HH:mm:ss")} />
          <DetailRow label="Network" value={ARC_TESTNET.name} />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {txHash && (
            <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer">
              <Button variant="outline" className="w-full">
                <ExternalLink className="h-4 w-4" /> View on explorer
              </Button>
            </a>
          )}
          {canDownloadReceipt && (
            <a href={`/api/receipt/${record.id}`}>
              <Button className="w-full">
                <Download className="h-4 w-4" /> Download receipt
              </Button>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
  onCopy,
  highlight,
}: {
  label: string;
  value: string;
  mono?: boolean;
  onCopy?: () => void;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
      <span className="shrink-0 text-ink-400">{label}</span>
      <div className="flex items-start gap-1.5 text-right">
        <span
          className={`${mono ? "break-all font-mono text-xs" : ""} ${
            highlight ? "font-medium text-ink-900" : "text-ink-700"
          }`}
        >
          {value}
        </span>
        {onCopy && (
          <button onClick={onCopy} className="shrink-0 text-ink-300 hover:text-ink-700" title="Copy">
            <Copy className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
