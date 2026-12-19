import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** Opens (and if needed creates) the deliveries database. */
export function openDb(path) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS riders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      key_hash TEXT NOT NULL UNIQUE,
      active INTEGER NOT NULL DEFAULT 1,
      push TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL,
      status TEXT NOT NULL,              -- unpaid | paid | pending | done | cancelled
      test INTEGER NOT NULL DEFAULT 0,   -- paid on the test payment page, no real money
      item TEXT NOT NULL,
      pickup_zone TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      dropoff_zone TEXT NOT NULL,
      dropoff_address TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_phone TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL,
      rider_id INTEGER REFERENCES riders(id),
      customer_push TEXT,
      created_at INTEGER NOT NULL,
      paid_at INTEGER,
      accepted_at INTEGER,
      done_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS jobs_status ON jobs(status);
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL REFERENCES jobs(id),
      sender TEXT NOT NULL,              -- customer | rider | system
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS messages_job ON messages(job_id, id);
    CREATE TABLE IF NOT EXISTS payments (
      external_id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id),
      trans_id TEXT UNIQUE,
      amount INTEGER NOT NULL,
      mode TEXT NOT NULL,                -- test | sandbox | live
      status TEXT NOT NULL,              -- CREATED | PENDING | SUCCESSFUL | FAILED | EXPIRED
      link TEXT,
      created_at INTEGER NOT NULL,
      checked_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS payments_job ON payments(job_id);
    CREATE TABLE IF NOT EXISTS price_chat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rider_id INTEGER NOT NULL REFERENCES riders(id),
      sender TEXT NOT NULL,              -- bot | rider
      qid TEXT,                          -- the pricing question this line asks or answers
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS price_chat_rider ON price_chat(rider_id, id);
  `);
  const cols = db.prepare('PRAGMA table_info(payments)').all().map(c => c.name);
  if (!cols.includes('kind')) db.exec("ALTER TABLE payments ADD COLUMN kind TEXT NOT NULL DEFAULT 'link'"); // link = Fapshi page, direct = prompt on the phone, card = Notch Pay page
  if (!cols.includes('phone')) db.exec('ALTER TABLE payments ADD COLUMN phone TEXT');
  if (!cols.includes('provider')) db.exec("ALTER TABLE payments ADD COLUMN provider TEXT NOT NULL DEFAULT 'fapshi'"); // fapshi (Mobile Money) | notchpay (cards)
  const jobCols = db.prepare('PRAGMA table_info(jobs)').all().map(c => c.name);
  const jobAdds = {
    urgency: "TEXT NOT NULL DEFAULT 'normal'", // normal | express
    fragile: 'INTEGER NOT NULL DEFAULT 0',
    bulky: 'INTEGER NOT NULL DEFAULT 0',
    price_review: 'INTEGER NOT NULL DEFAULT 0', // 1 = a rider must confirm the price before payment
    price_lines: 'TEXT',                        // JSON breakdown of the price, shown to the customer
    price_by: 'INTEGER REFERENCES riders(id)',  // rider who confirmed the price
    emailed_at: 'INTEGER'                       // completion receipt sent to the business inbox
  };
  for (const [name, type] of Object.entries(jobAdds)) if (!jobCols.includes(name)) db.exec(`ALTER TABLE jobs ADD COLUMN ${name} ${type}`);
  return db;
}
