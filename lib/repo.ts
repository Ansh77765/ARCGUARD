import { getDb } from "./db";
import type { ContactRecord, PaymentRequestRecord, RequestStatus, PaymentType } from "./types";

function rowToRequest(row: any): PaymentRequestRecord {
  return {
    id: row.id,
    onChainId: row.on_chain_id,
    senderAddress: row.sender_address,
    recipientAddress: row.recipient_address,
    amount: row.amount,
    note: row.note,
    status: row.status,
    paymentType: (row.payment_type ?? "protected") as PaymentType,
    category: row.category,
    gasFee: row.gas_fee,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    txHashCreate: row.tx_hash_create,
    txHashResolve: row.tx_hash_resolve,
  };
}

function rowToContact(row: any): ContactRecord {
  return {
    id: row.id,
    ownerAddress: row.owner_address,
    label: row.label,
    address: row.address,
    isFavorite: !!row.is_favorite,
    createdAt: row.created_at,
  };
}

export function upsertWallet(address: string, label?: string, provider: "ethers" | "circle" = "ethers") {
  const db = getDb();
  db.prepare(
    `INSERT INTO wallets (address, label, provider) VALUES (?, ?, ?)
     ON CONFLICT(address) DO UPDATE SET label = excluded.label`
  ).run(address.toLowerCase(), label ?? null, provider);
}

export function getWallet(address: string) {
  const db = getDb();
  return db.prepare(`SELECT * FROM wallets WHERE address = ?`).get(address.toLowerCase()) as
    | { address: string; label: string | null; provider: string; created_at: string }
    | undefined;
}

/**
 * Records a payment — either a `protected` request (escrowed, starts
 * `pending`) or an `instant` transfer (settles immediately, recorded as
 * already `accepted`). Both share the same table/shape so history, search,
 * filters, and receipts work identically for either kind.
 */
export function recordPaymentRequest(input: {
  onChainId: number | null;
  senderAddress: string;
  recipientAddress: string;
  amount: string;
  note: string | null;
  category: string | null;
  paymentType: PaymentType;
  status: RequestStatus;
  expiresAt: string;
  txHashCreate: string;
  txHashResolve?: string | null;
  gasFee?: string | null;
}): PaymentRequestRecord {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO payment_requests
        (on_chain_id, sender_address, recipient_address, amount, note, status, payment_type, category, gas_fee, expires_at, tx_hash_create, tx_hash_resolve)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.onChainId,
      input.senderAddress.toLowerCase(),
      input.recipientAddress.toLowerCase(),
      input.amount,
      input.note,
      input.status,
      input.paymentType,
      input.category,
      input.gasFee ?? null,
      input.expiresAt,
      input.txHashCreate,
      input.txHashResolve ?? null
    );

  return getRequestById(Number(info.lastInsertRowid))!;
}

export function updateRequestStatus(
  onChainId: number,
  status: RequestStatus,
  txHashResolve: string,
  gasFee?: string | null
) {
  const db = getDb();
  db.prepare(
    `UPDATE payment_requests SET status = ?, tx_hash_resolve = ?, gas_fee = COALESCE(?, gas_fee) WHERE on_chain_id = ?`
  ).run(status, txHashResolve, gasFee ?? null, onChainId);
}

export function expireDueRequests() {
  const db = getDb();
  db.prepare(
    `UPDATE payment_requests SET status = 'expired'
     WHERE status = 'pending' AND expires_at <= datetime('now')`
  ).run();
}

export function getRequestById(id: number): PaymentRequestRecord | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM payment_requests WHERE id = ?`).get(id);
  return row ? rowToRequest(row) : null;
}

export function getRequestByOnChainId(onChainId: number): PaymentRequestRecord | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM payment_requests WHERE on_chain_id = ?`).get(onChainId);
  return row ? rowToRequest(row) : null;
}

export interface ListRequestsFilter {
  address: string;
  direction?: "sent" | "received" | "all";
  status?: RequestStatus | "all";
  paymentType?: PaymentType | "all";
  category?: string | "all";
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export function listRequests(filter: ListRequestsFilter): {
  items: PaymentRequestRecord[];
  total: number;
} {
  expireDueRequests();
  const db = getDb();
  const address = filter.address.toLowerCase();
  const direction = filter.direction ?? "all";
  const status = filter.status ?? "all";
  const paymentType = filter.paymentType ?? "all";
  const category = filter.category ?? "all";
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 10;

  const clauses: string[] = [];
  const params: any[] = [];

  if (direction === "sent") {
    clauses.push("sender_address = ?");
    params.push(address);
  } else if (direction === "received") {
    clauses.push("recipient_address = ?");
    params.push(address);
  } else {
    clauses.push("(sender_address = ? OR recipient_address = ?)");
    params.push(address, address);
  }

  if (status !== "all") {
    clauses.push("status = ?");
    params.push(status);
  }

  if (paymentType !== "all") {
    clauses.push("payment_type = ?");
    params.push(paymentType);
  }

  if (category !== "all") {
    clauses.push("category = ?");
    params.push(category);
  }

  if (filter.dateFrom) {
    clauses.push("created_at >= ?");
    params.push(filter.dateFrom);
  }
  if (filter.dateTo) {
    clauses.push("created_at <= ?");
    params.push(filter.dateTo);
  }

  if (filter.search) {
    clauses.push(
      "(note LIKE ? OR sender_address LIKE ? OR recipient_address LIKE ? OR tx_hash_create LIKE ? OR tx_hash_resolve LIKE ?)"
    );
    const like = `%${filter.search.toLowerCase()}%`;
    params.push(like, like, like, like, like);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const total = (
    db.prepare(`SELECT COUNT(*) as c FROM payment_requests ${where}`).get(...params) as any
  ).c as number;

  const items = db
    .prepare(
      `SELECT * FROM payment_requests ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, (page - 1) * pageSize)
    .map(rowToRequest);

  return { items, total };
}

export function dashboardStats(address: string) {
  const db = getDb();
  const addr = address.toLowerCase();
  expireDueRequests();

  const pending = (
    db
      .prepare(
        `SELECT COUNT(*) c FROM payment_requests WHERE recipient_address = ? AND status = 'pending'`
      )
      .get(addr) as any
  ).c as number;

  const totalSent = (
    db
      .prepare(
        `SELECT COALESCE(SUM(CAST(amount as REAL)), 0) s FROM payment_requests
         WHERE sender_address = ? AND status = 'accepted'`
      )
      .get(addr) as any
  ).s as number;

  const totalReceived = (
    db
      .prepare(
        `SELECT COALESCE(SUM(CAST(amount as REAL)), 0) s FROM payment_requests
         WHERE recipient_address = ? AND status = 'accepted'`
      )
      .get(addr) as any
  ).s as number;

  const categoryRows = db
    .prepare(
      `SELECT COALESCE(category, 'other') category, SUM(CAST(amount as REAL)) total
       FROM payment_requests
       WHERE sender_address = ? AND status = 'accepted'
       GROUP BY COALESCE(category, 'other')
       ORDER BY total DESC`
    )
    .all(addr) as { category: string; total: number }[];

  return { pendingCount: pending, totalSent, totalReceived, categoryBreakdown: categoryRows };
}

export function listContacts(ownerAddress: string): ContactRecord[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM contacts WHERE owner_address = ? ORDER BY is_favorite DESC, label ASC`
    )
    .all(ownerAddress.toLowerCase())
    .map(rowToContact);
}

export function addContact(ownerAddress: string, label: string, address: string): ContactRecord {
  const db = getDb();
  db.prepare(
    `INSERT INTO contacts (owner_address, label, address) VALUES (?, ?, ?)
     ON CONFLICT(owner_address, address) DO UPDATE SET label = excluded.label`
  ).run(ownerAddress.toLowerCase(), label, address.toLowerCase());
  const row = db
    .prepare(`SELECT * FROM contacts WHERE owner_address = ? AND address = ?`)
    .get(ownerAddress.toLowerCase(), address.toLowerCase());
  return rowToContact(row);
}

export function deleteContact(ownerAddress: string, id: number) {
  const db = getDb();
  db.prepare(`DELETE FROM contacts WHERE id = ? AND owner_address = ?`).run(
    id,
    ownerAddress.toLowerCase()
  );
}

export function setContactFavorite(ownerAddress: string, id: number, isFavorite: boolean) {
  const db = getDb();
  db.prepare(`UPDATE contacts SET is_favorite = ? WHERE id = ? AND owner_address = ?`).run(
    isFavorite ? 1 : 0,
    id,
    ownerAddress.toLowerCase()
  );
}

/** Counterparty addresses the user has transacted with recently but hasn't saved as a contact. */
export function recentUnsavedCounterparties(ownerAddress: string, limit = 5) {
  const db = getDb();
  const addr = ownerAddress.toLowerCase();
  const rows = db
    .prepare(
      `SELECT CASE WHEN sender_address = ? THEN recipient_address ELSE sender_address END AS counterparty,
              MAX(created_at) as last_at
       FROM payment_requests
       WHERE (sender_address = ? OR recipient_address = ?)
         AND CASE WHEN sender_address = ? THEN recipient_address ELSE sender_address END NOT IN (
           SELECT address FROM contacts WHERE owner_address = ?
         )
       GROUP BY counterparty
       ORDER BY last_at DESC
       LIMIT ?`
    )
    .all(addr, addr, addr, addr, addr, limit) as { counterparty: string; last_at: string }[];
  return rows.map((r) => r.counterparty);
}
