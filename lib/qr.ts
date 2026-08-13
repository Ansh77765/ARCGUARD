/**
 * ArcGuard encodes payment details into a small custom URI scheme so a QR
 * code can pre-fill the "Send" form:
 *   arcguard:<recipientAddress>?amount=<decimal>&note=<url-encoded note>
 */
export function encodePaymentUri(params: { address: string; amount?: string; note?: string }) {
  const search = new URLSearchParams();
  if (params.amount) search.set("amount", params.amount);
  if (params.note) search.set("note", params.note);
  const qs = search.toString();
  return `arcguard:${params.address}${qs ? `?${qs}` : ""}`;
}

export function decodePaymentUri(uri: string): { address: string; amount?: string; note?: string } | null {
  const trimmed = uri.trim();
  if (!trimmed.startsWith("arcguard:")) return null;
  const rest = trimmed.slice("arcguard:".length);
  const [address, qs] = rest.split("?");
  if (!address) return null;
  const search = new URLSearchParams(qs ?? "");
  return {
    address,
    amount: search.get("amount") ?? undefined,
    note: search.get("note") ?? undefined,
  };
}
