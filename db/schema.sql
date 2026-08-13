-- ArcGuard local database.
--
-- Blockchain state (payment requests, transfers) is the source of truth,
-- read straight from Arc Testnet via events/getPaymentRequest. This DB is a
-- fast-access mirror + off-chain metadata store: it lets list/search/filter/
-- pagination be instant instead of re-scanning chain events on every page
-- load, and it stores things that don't belong on-chain (contact labels).

CREATE TABLE IF NOT EXISTS wallets (
  address TEXT PRIMARY KEY,
  label TEXT,
  provider TEXT NOT NULL DEFAULT 'ethers',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_address TEXT NOT NULL,
  label TEXT NOT NULL,
  address TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(owner_address, address)
);

CREATE TABLE IF NOT EXISTS payment_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  on_chain_id INTEGER UNIQUE,
  sender_address TEXT NOT NULL,
  recipient_address TEXT NOT NULL,
  amount TEXT NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_type TEXT NOT NULL DEFAULT 'protected',
  category TEXT,
  gas_fee TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  tx_hash_create TEXT,
  tx_hash_resolve TEXT
);

CREATE INDEX IF NOT EXISTS idx_requests_sender ON payment_requests(sender_address);
CREATE INDEX IF NOT EXISTS idx_requests_recipient ON payment_requests(recipient_address);
CREATE INDEX IF NOT EXISTS idx_requests_status ON payment_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_type ON payment_requests(payment_type);
CREATE INDEX IF NOT EXISTS idx_requests_category ON payment_requests(category);
CREATE INDEX IF NOT EXISTS idx_requests_txcreate ON payment_requests(tx_hash_create);
CREATE INDEX IF NOT EXISTS idx_requests_txresolve ON payment_requests(tx_hash_resolve);
