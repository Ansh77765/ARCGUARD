import Database from "better-sqlite3";
import * as fs from "fs";
import * as path from "path";

let _db: Database.Database | null = null;

/** Lazily-initialized singleton SQLite connection, schema applied on first use. */
export function getDb() {
  if (_db) return _db;

  const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "db", "arcguard.sqlite3");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");

  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  db.exec(fs.readFileSync(schemaPath, "utf-8"));
  migrate(db);

  _db = db;
  return db;
}

/**
 * Lightweight forward-only migration for columns added after the initial
 * schema shipped. `CREATE TABLE IF NOT EXISTS` won't retrofit new columns
 * onto a database file created by an older version of schema.sql, so we
 * add them here if missing. Safe to run on every boot.
 */
function migrate(db: Database.Database) {
  const requestCols = new Set(
    (db.prepare(`PRAGMA table_info(payment_requests)`).all() as any[]).map((c) => c.name)
  );
  if (!requestCols.has("payment_type")) {
    db.exec(`ALTER TABLE payment_requests ADD COLUMN payment_type TEXT NOT NULL DEFAULT 'protected'`);
  }
  if (!requestCols.has("category")) {
    db.exec(`ALTER TABLE payment_requests ADD COLUMN category TEXT`);
  }
  if (!requestCols.has("gas_fee")) {
    db.exec(`ALTER TABLE payment_requests ADD COLUMN gas_fee TEXT`);
  }

  const contactCols = new Set(
    (db.prepare(`PRAGMA table_info(contacts)`).all() as any[]).map((c) => c.name)
  );
  if (!contactCols.has("is_favorite")) {
    db.exec(`ALTER TABLE contacts ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0`);
  }
}
