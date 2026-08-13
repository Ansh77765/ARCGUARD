"use client";

import * as React from "react";
import { UserPlus, Trash2, Send, Star, Zap, Plus } from "lucide-react";
import Link from "next/link";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { toast } from "@/components/ui/use-toast";
import { isValidAddress } from "@/lib/wallet";
import { shortAddress } from "@/lib/chain";
import type { ContactRecord } from "@/lib/types";

export default function ContactsPage() {
  const { wallet } = useWallet();
  const [contacts, setContacts] = React.useState<ContactRecord[]>([]);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [label, setLabel] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => {
    if (!wallet) return;
    fetch(`/api/contacts?address=${wallet.address}`)
      .then((r) => r.json())
      .then((d) => {
        setContacts(d.contacts ?? []);
        setRecent(d.recent ?? []);
      });
  }, [wallet]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function addContact(prefillLabel?: string, prefillAddress?: string) {
    setError(null);
    const l = prefillLabel ?? label;
    const a = prefillAddress ?? address;
    if (!l.trim()) return setError("Give this contact a name.");
    if (!isValidAddress(a)) return setError("Enter a valid wallet address.");
    if (!wallet) return;

    setBusy(true);
    try {
      await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerAddress: wallet.address, label: l, address: a }),
      });
      setLabel("");
      setAddress("");
      toast({ title: "Contact saved", variant: "success" });
      load();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!wallet) return;
    await fetch(`/api/contacts?address=${wallet.address}&id=${id}`, { method: "DELETE" });
    load();
  }

  async function toggleFavorite(c: ContactRecord) {
    if (!wallet) return;
    setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, isFavorite: !x.isFavorite } : x)));
    await fetch("/api/contacts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerAddress: wallet.address, id: c.id, isFavorite: !c.isFavorite }),
    });
    load();
  }

  if (!wallet) return null;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink-900">Contacts</h1>
        <p className="mt-1 text-sm text-ink-500">
          Save trusted addresses, star favorites, and pay them in one click.
        </p>
      </div>

      <div className="card space-y-3 p-5">
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <div>
            <Label>Name</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Alex" />
          </div>
          <div>
            <Label>Address</Label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x..."
              className="font-mono"
            />
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button loading={busy} onClick={() => addContact()}>
          <UserPlus className="h-4 w-4" /> Save contact
        </Button>
      </div>

      {contacts.some((c) => c.isFavorite) && (
        <section>
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">Favorites</h2>
          <div className="space-y-2">
            {contacts
              .filter((c) => c.isFavorite)
              .map((c) => (
                <ContactRow key={c.id} contact={c} onToggleFavorite={toggleFavorite} onRemove={remove} />
              ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">
          All contacts ({contacts.length})
        </h2>
        {contacts.length === 0 ? (
          <p className="card p-6 text-center text-sm text-ink-400">No contacts saved yet.</p>
        ) : (
          <div className="space-y-2">
            {contacts
              .filter((c) => !c.isFavorite)
              .map((c) => (
                <ContactRow key={c.id} contact={c} onToggleFavorite={toggleFavorite} onRemove={remove} />
              ))}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-400">
            Recent — not yet saved
          </h2>
          <div className="space-y-2">
            {recent.map((addr) => (
              <div key={addr} className="card flex items-center justify-between p-4">
                <p className="font-mono text-xs text-ink-500">{shortAddress(addr, 6)}</p>
                <button
                  onClick={() => addContact(shortAddress(addr, 4), addr)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-arc-600 hover:bg-arc-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Save
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ContactRow({
  contact,
  onToggleFavorite,
  onRemove,
}: {
  contact: ContactRecord;
  onToggleFavorite: (c: ContactRecord) => void;
  onRemove: (id: number) => void;
}) {
  return (
    <div className="card flex items-center justify-between p-4">
      <div className="flex items-center gap-2">
        <button
          onClick={() => onToggleFavorite(contact)}
          title={contact.isFavorite ? "Unfavorite" : "Favorite"}
          className={contact.isFavorite ? "text-amber-400" : "text-ink-300 hover:text-amber-400"}
        >
          <Star className="h-4 w-4" fill={contact.isFavorite ? "currentColor" : "none"} />
        </button>
        <div>
          <p className="text-sm font-medium text-ink-900">{contact.label}</p>
          <p className="font-mono text-xs text-ink-400">{shortAddress(contact.address, 6)}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Link href={`/dashboard/send?to=${contact.address}&type=instant`}>
          <button className="rounded-lg p-2 text-ink-400 hover:bg-ink-50 hover:text-ink-700" title="Pay instantly">
            <Zap className="h-4 w-4" />
          </button>
        </Link>
        <Link href={`/dashboard/send?to=${contact.address}`}>
          <button className="rounded-lg p-2 text-ink-400 hover:bg-arc-50 hover:text-arc-600" title="Send">
            <Send className="h-4 w-4" />
          </button>
        </Link>
        <button
          onClick={() => onRemove(contact.id)}
          className="rounded-lg p-2 text-ink-400 hover:bg-red-50 hover:text-red-600"
          title="Remove"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
