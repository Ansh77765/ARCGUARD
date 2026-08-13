"use client";

import * as React from "react";
import { QrCode, ScanLine, Send, Users, ChevronDown, Zap, ShieldCheck, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useWallet } from "@/hooks/useWallet";
import { UnlockModal } from "@/components/UnlockModal";
import { QrModal } from "@/components/QrModal";
import { ScanQrModal, type ScannedPayment } from "@/components/ScanQrModal";
import { CategoryPicker } from "@/components/CategoryPicker";
import { toast } from "@/components/ui/use-toast";
import { isValidAddress } from "@/lib/wallet";
import {
  getPaymentsContract,
  ensureAllowance,
  toBaseUnits,
  sendInstantTransfer,
  gasFeeFromReceipt,
} from "@/lib/contract";
import type { ContactRecord, ExpiryOption, Category, PaymentType } from "@/lib/types";
import { EXPIRY_LABELS, CATEGORY_LABELS } from "@/lib/types";
import { shortAddress } from "@/lib/chain";
import { ethers } from "ethers";
import ArcGuardAbi from "@/lib/abi/ArcGuardPayments.json";
import { CONTRACT_ADDRESS } from "@/lib/chain";
import { useSearchParams, useRouter } from "next/navigation";

export default function SendPage() {
  return (
    <React.Suspense fallback={<div className="py-16 text-center text-sm text-ink-400">Loading…</div>}>
      <SendPageInner />
    </React.Suspense>
  );
}

type Stage = "form" | "confirm";

function SendPageInner() {
  const { wallet, signer, isUnlocked, refreshBalance } = useWallet();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [paymentType, setPaymentType] = React.useState<PaymentType>("protected");
  const [stage, setStage] = React.useState<Stage>("form");

  const [recipient, setRecipient] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  const [category, setCategory] = React.useState<Category | null>(null);
  const [expiry, setExpiry] = React.useState<ExpiryOption>(3600);

  const [contacts, setContacts] = React.useState<ContactRecord[]>([]);
  const [showContacts, setShowContacts] = React.useState(false);
  const [showUnlock, setShowUnlock] = React.useState(false);
  const [showScan, setShowScan] = React.useState(false);
  const [qrValue, setQrValue] = React.useState<string | null>(null);

  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [step, setStep] = React.useState<"idle" | "approving" | "sending" | "confirming">("idle");

  React.useEffect(() => {
    const to = searchParams.get("to");
    if (to) setRecipient(to);
    const type = searchParams.get("type");
    if (type === "instant" || type === "protected") setPaymentType(type);
    const amt = searchParams.get("amount");
    if (amt) setAmount(amt);
  }, [searchParams]);

  React.useEffect(() => {
    if (!wallet) return;
    fetch(`/api/contacts?address=${wallet.address}`)
      .then((r) => r.json())
      .then((d) => setContacts(d.contacts ?? []));
  }, [wallet]);

  function applyScan(result: ScannedPayment) {
    setRecipient(result.address);
    if (result.amount) setAmount(result.amount);
    if (result.note) setNote(result.note);
    setShowScan(false);
    setError(null);
    toast({ title: "QR code scanned", description: shortAddress(result.address), variant: "success" });
  }

  function validate(): string | null {
    if (!isValidAddress(recipient)) return "Enter a valid Arc Testnet wallet address.";
    if (wallet && recipient.toLowerCase() === wallet.address.toLowerCase())
      return "You can't send to yourself.";
    const n = Number(amount);
    if (!amount || isNaN(n) || n <= 0) return "Enter an amount greater than 0.";
    return null;
  }

  function goToConfirm() {
    setError(null);
    const validationError = validate();
    if (validationError) return setError(validationError);
    setStage("confirm");
  }

  async function submit() {
    if (!isUnlocked) {
      setShowUnlock(true);
      return;
    }
    await doSubmit();
  }

  async function doSubmit() {
    if (!signer || !wallet) return;
    setBusy(true);
    setError(null);
    try {
      if (paymentType === "instant") {
        setStep("sending");
        const { tx, receipt } = await sendInstantTransfer(signer, recipient, amount);
        setStep("confirming");
        const gasFee = gasFeeFromReceipt(receipt);
        const now = new Date().toISOString();

        await fetch("/api/requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            onChainId: null,
            senderAddress: wallet.address,
            recipientAddress: recipient,
            amount,
            note: note || null,
            category,
            paymentType: "instant",
            status: "accepted",
            expiresAt: now,
            txHashCreate: tx.hash,
            txHashResolve: tx.hash,
            gasFee,
          }),
        });

        toast({
          title: "USDC sent",
          description: `${amount} USDC to ${shortAddress(recipient)}`,
          variant: "success",
        });
      } else {
        setStep("approving");
        await ensureAllowance(signer, wallet.address, amount);

        setStep("sending");
        const contract = getPaymentsContract(signer);
        const tx = await contract.createPaymentRequest(recipient, toBaseUnits(amount), note || "", expiry);

        setStep("confirming");
        const receipt = await tx.wait();
        const gasFee = gasFeeFromReceipt(receipt);

        const iface = new ethers.Interface(ArcGuardAbi as any);
        let onChainId: number | null = null;
        for (const log of receipt.logs) {
          if (log.address.toLowerCase() !== CONTRACT_ADDRESS.toLowerCase()) continue;
          try {
            const parsed = iface.parseLog(log);
            if (parsed?.name === "PaymentRequestCreated") {
              onChainId = Number(parsed.args.id);
              break;
            }
          } catch {
            // not one of our events, skip
          }
        }

        if (onChainId) {
          await fetch("/api/requests", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              onChainId,
              senderAddress: wallet.address,
              recipientAddress: recipient,
              amount,
              note: note || null,
              category,
              paymentType: "protected",
              status: "pending",
              expiresAt: new Date(Date.now() + expiry * 1000).toISOString(),
              txHashCreate: tx.hash,
              gasFee,
            }),
          });
        }

        toast({
          title: "Payment request sent",
          description: `${amount} USDC to ${shortAddress(recipient)}`,
          variant: "success",
        });
      }

      refreshBalance();
      setRecipient("");
      setAmount("");
      setNote("");
      setCategory(null);
      setStage("form");
    } catch (e: any) {
      console.error(e);
      setError(e?.shortMessage || e?.message || "Transaction failed.");
      toast({ title: "Transaction failed", description: e?.shortMessage, variant: "error" });
    } finally {
      setBusy(false);
      setStep("idle");
    }
  }

  if (!wallet) return null;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Send USDC</h1>
        <p className="mt-1 text-sm text-ink-500">
          Choose Instant to settle right away, or Protected to escrow funds until the recipient accepts.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            setPaymentType("instant");
            setStage("form");
          }}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
            paymentType === "instant"
              ? "border-ink-900 bg-ink-900 text-white"
              : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
          }`}
        >
          <Zap className="h-4 w-4" /> Instant Transfer
        </button>
        <button
          onClick={() => {
            setPaymentType("protected");
            setStage("form");
          }}
          className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
            paymentType === "protected"
              ? "border-ink-900 bg-ink-900 text-white"
              : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
          }`}
        >
          <ShieldCheck className="h-4 w-4" /> Protected Transfer
        </button>
      </div>

      {stage === "form" ? (
        <div className="card space-y-4 p-6">
          {paymentType === "instant" ? (
            <p className="rounded-xl bg-ink-50 p-3 text-xs text-ink-500">
              USDC moves to the recipient immediately once you confirm — there's no escrow or accept step.
            </p>
          ) : (
            <p className="rounded-xl bg-arc-50 p-3 text-xs text-arc-700">
              Funds are escrowed in the ArcGuard contract the moment you send this — they only reach the
              recipient once they accept.
            </p>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label className="mb-0">Recipient wallet address</Label>
              <button
                type="button"
                onClick={() => setShowContacts((v) => !v)}
                className="flex items-center gap-1 text-xs font-medium text-arc-600 hover:underline"
              >
                <Users className="h-3 w-3" /> Contacts <ChevronDown className="h-3 w-3" />
              </button>
            </div>
            <div className="flex gap-2">
              <Input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="0x..."
                className="font-mono"
              />
              <button
                type="button"
                onClick={() => setShowScan(true)}
                title="Scan QR"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
              >
                <ScanLine className="h-4 w-4" />
              </button>
            </div>
            {showContacts && (
              <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-ink-100">
                {contacts.length === 0 ? (
                  <p className="p-3 text-xs text-ink-400">No saved contacts yet.</p>
                ) : (
                  contacts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setRecipient(c.address);
                        setShowContacts(false);
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-ink-50"
                    >
                      <span className="font-medium text-ink-800">{c.label}</span>
                      <span className="font-mono text-xs text-ink-400">{shortAddress(c.address, 4)}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div>
            <Label>Amount (USDC)</Label>
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
            />
          </div>

          <div>
            <Label>Category (optional)</Label>
            <CategoryPicker value={category} onChange={setCategory} />
          </div>

          {paymentType === "protected" && (
            <>
              <div>
                <Label>Note (optional)</Label>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={280} />
              </div>

              <div>
                <Label>Request expires in</Label>
                <div className="grid grid-cols-3 gap-2">
                  {([900, 3600, 86400] as ExpiryOption[]).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setExpiry(opt)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                        expiry === opt
                          ? "border-ink-900 bg-ink-900 text-white"
                          : "border-ink-200 bg-white text-ink-600 hover:bg-ink-50"
                      }`}
                    >
                      {EXPIRY_LABELS[opt]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-2 border-t border-ink-100 pt-4">
            <button
              type="button"
              onClick={() => router.push("/dashboard/receive")}
              className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-800"
            >
              <QrCode className="h-3.5 w-3.5" /> Show my QR to receive
            </button>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button className="w-full" size="lg" onClick={goToConfirm}>
            <Send className="h-4 w-4" /> Review &amp; continue
          </Button>
        </div>
      ) : (
        <div className="card space-y-5 p-6">
          <button
            onClick={() => setStage("form")}
            className="flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-800"
          >
            <ArrowLeft className="h-3 w-3" /> Edit details
          </button>

          <div className="text-center">
            <p className="text-sm text-ink-500">You're sending</p>
            <p className="font-display text-4xl font-semibold text-ink-900">${amount} USDC</p>
            <p className="mt-1 text-xs text-ink-400">
              {paymentType === "instant" ? "Instant Transfer · settles now" : "Protected Transfer · escrowed until accepted"}
            </p>
          </div>

          <div className="space-y-2 rounded-xl bg-ink-50 p-4 text-sm">
            <Row label="Recipient" value={recipient} mono />
            <Row label="Payment type" value={paymentType === "instant" ? "Instant Transfer" : "Protected Transfer"} />
            {category && <Row label="Category" value={CATEGORY_LABELS[category]} />}
            {paymentType === "protected" && <Row label="Expires in" value={EXPIRY_LABELS[expiry]} />}
            {note && <Row label="Note" value={note} />}
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button className="w-full" size="lg" loading={busy} onClick={submit}>
            {step === "approving" && "Approving USDC…"}
            {step === "sending" && "Sending…"}
            {step === "confirming" && "Confirming on Arc Testnet…"}
            {step === "idle" && `Confirm & send ${paymentType === "instant" ? "instantly" : "request"}`}
          </Button>
        </div>
      )}

      {showUnlock && (
        <UnlockModal
          onUnlocked={() => {
            setShowUnlock(false);
            doSubmit();
          }}
          onCancel={() => setShowUnlock(false)}
        />
      )}

      {showScan && <ScanQrModal onScanned={applyScan} onClose={() => setShowScan(false)} />}

      {qrValue && <QrModal value={qrValue} title="Scan to pay me" onClose={() => setQrValue(null)} />}
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-ink-400">{label}</span>
      <span className={`text-right text-ink-800 ${mono ? "break-all font-mono text-xs" : ""}`}>{value}</span>
    </div>
  );
}
