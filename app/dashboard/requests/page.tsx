"use client";

import * as React from "react";
import { Check, X, Ban, Clock, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useWallet } from "@/hooks/useWallet";
import { UnlockModal } from "@/components/UnlockModal";
import { Button } from "@/components/ui/button";
import { PaymentTypeBadge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/CategoryPicker";
import { toast } from "@/components/ui/use-toast";
import { shortAddress } from "@/lib/chain";
import { getPaymentsContract, gasFeeFromReceipt } from "@/lib/contract";
import type { PaymentRequestRecord } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/types";
import { formatDistanceToNow } from "date-fns";

type Action = "accept" | "reject" | "cancel";

export default function RequestsPage() {
  const { wallet, signer, isUnlocked, refreshBalance } = useWallet();
  const [incoming, setIncoming] = React.useState<PaymentRequestRecord[]>([]);
  const [outgoing, setOutgoing] = React.useState<PaymentRequestRecord[]>([]);
  const [pendingAction, setPendingAction] = React.useState<{
    request: PaymentRequestRecord;
    action: Action;
  } | null>(null);
  const [showUnlock, setShowUnlock] = React.useState(false);
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    if (!wallet) return;
    const [inRes, outRes] = await Promise.all([
      fetch(`/api/requests?address=${wallet.address}&direction=received&status=pending&pageSize=50`).then(
        (r) => r.json()
      ),
      fetch(`/api/requests?address=${wallet.address}&direction=sent&status=pending&pageSize=50`).then(
        (r) => r.json()
      ),
    ]);
    setIncoming(inRes.items ?? []);
    setOutgoing(outRes.items ?? []);
  }, [wallet]);

  React.useEffect(() => {
    load();
  }, [load]);

  function requestAction(request: PaymentRequestRecord, action: Action) {
    setPendingAction({ request, action });
    if (!isUnlocked) {
      setShowUnlock(true);
    } else {
      execute(request, action);
    }
  }

  async function execute(request: PaymentRequestRecord, action: Action) {
    if (!signer || !request.onChainId) return;
    setBusyId(request.id);
    try {
      const contract = getPaymentsContract(signer);
      const tx =
        action === "accept"
          ? await contract.acceptPayment(request.onChainId)
          : action === "reject"
          ? await contract.rejectPayment(request.onChainId)
          : await contract.cancelPayment(request.onChainId);

      const receipt = await tx.wait();
      const status = action === "accept" ? "accepted" : action === "reject" ? "rejected" : "cancelled";
      const gasFee = gasFeeFromReceipt(receipt);

      await fetch(`/api/requests/${request.onChainId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, txHashResolve: receipt.hash, gasFee }),
      });

      toast({
        title:
          action === "accept"
            ? "Payment accepted"
            : action === "reject"
            ? "Payment rejected"
            : "Request cancelled",
        description: `${request.amount} USDC`,
        variant: action === "reject" ? "default" : "success",
      });

      refreshBalance();
      load();
    } catch (e: any) {
      toast({ title: "Transaction failed", description: e?.shortMessage || e?.message, variant: "error" });
    } finally {
      setBusyId(null);
      setPendingAction(null);
    }
  }

  if (!wallet) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Payment requests</h1>
        <p className="mt-1 text-sm text-ink-500">
          Review incoming requests before any USDC moves, or cancel one you sent.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-700">
          Incoming ({incoming.length})
        </h2>
        {incoming.length === 0 ? (
          <p className="card p-6 text-center text-sm text-ink-400">No pending requests to review.</p>
        ) : (
          <div className="space-y-3">
            {incoming.map((r) => (
              <div key={r.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-ink-500">
                    From <span className="font-mono text-ink-800">{shortAddress(r.senderAddress)}</span>
                  </p>
                  <p className="font-display text-lg font-semibold text-ink-900">${r.amount} USDC</p>
                  {r.note && <p className="text-sm text-ink-500">"{r.note}"</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {r.category && (
                      <span className="flex items-center gap-1 rounded-full bg-ink-50 px-2 py-0.5 text-xs text-ink-500">
                        <CategoryIcon category={r.category} className="h-3 w-3" />
                        {CATEGORY_LABELS[r.category] ?? r.category}
                      </span>
                    )}
                    <p className="flex items-center gap-1 text-xs text-ink-400">
                      <Clock className="h-3 w-3" />
                      Expires {formatDistanceToNow(new Date(r.expiresAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/tx/${r.id}`}
                    className="hidden items-center gap-1 text-xs font-medium text-ink-400 hover:text-ink-700 sm:flex"
                  >
                    Details <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === r.id}
                    onClick={() => requestAction(r, "accept")}
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busyId === r.id}
                    onClick={() => requestAction(r, "reject")}
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-medium text-ink-700">Sent, awaiting response ({outgoing.length})</h2>
        {outgoing.length === 0 ? (
          <p className="card p-6 text-center text-sm text-ink-400">Nothing pending.</p>
        ) : (
          <div className="space-y-3">
            {outgoing.map((r) => (
              <div key={r.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-ink-500">
                    To <span className="font-mono text-ink-800">{shortAddress(r.recipientAddress)}</span>
                  </p>
                  <p className="font-display text-lg font-semibold text-ink-900">${r.amount} USDC</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-400">
                    <Clock className="h-3 w-3" />
                    Expires {formatDistanceToNow(new Date(r.expiresAt), { addSuffix: true })}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  loading={busyId === r.id}
                  onClick={() => requestAction(r, "cancel")}
                >
                  <Ban className="h-3.5 w-3.5" /> Cancel
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {showUnlock && pendingAction && (
        <UnlockModal
          onUnlocked={() => {
            setShowUnlock(false);
            execute(pendingAction.request, pendingAction.action);
          }}
          onCancel={() => {
            setShowUnlock(false);
            setPendingAction(null);
          }}
        />
      )}
    </div>
  );
}
