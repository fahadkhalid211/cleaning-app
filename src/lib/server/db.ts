import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ADDON_SEED, SERVICE_SEED } from '@/lib/catalog-seed';
import { HOSTEL_BEDS_SEED, HOSTEL_ROOMS_SEED } from '@/lib/hostel-seed';
import { hashPassword } from './passwords';

// One SQLite file. In production it lives OUTSIDE the deployed folder by default,
// so a fresh GitHub deploy never wipes customer bookings.
function resolveDbPath(): string {
  if (process.env.DATABASE_PATH) return path.resolve(process.env.DATABASE_PATH);
  if (process.env.NODE_ENV === 'production') return path.join(os.homedir(), 'hoodie-data', 'hoodie.db');
  return path.join(process.cwd(), 'data', 'hoodie.db');
}

const SCHEMA = `
-- One row per chat for the admin's figures. No names or messages, so it outlives the chat itself.
CREATE TABLE IF NOT EXISTS chat_stats (
  chat_id    TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  bookings   INTEGER NOT NULL DEFAULT 0,
  rating     INTEGER
);

-- Booking chat memory. id is a hash of the visitor's chat cookie; rows are deleted after 30 days.
CREATE TABLE IF NOT EXISTS chat_sessions (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  data_json  TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('customer','cleaner','admin')),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone         TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_password_resets_user ON password_resets(user_id);

CREATE TABLE IF NOT EXISTS services (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  short           TEXT NOT NULL,
  description     TEXT NOT NULL,
  hourly_rate     REAL NOT NULL CHECK (hourly_rate > 0),
  min_hours       REAL NOT NULL CHECK (min_hours > 0),
  time_multiplier REAL NOT NULL DEFAULT 1,
  icon            TEXT NOT NULL DEFAULT 'Sparkles',
  includes_json   TEXT NOT NULL DEFAULT '[]',
  sort            INTEGER NOT NULL DEFAULT 0,
  active          INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS addons (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  price        REAL NOT NULL CHECK (price >= 0),
  duration_min INTEGER NOT NULL CHECK (duration_min >= 0),
  unit         TEXT NOT NULL DEFAULT 'item',
  sort         INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE,
  customer_id   INTEGER NOT NULL REFERENCES users(id),
  cleaner_id    INTEGER NOT NULL REFERENCES users(id),
  service_id    TEXT NOT NULL,
  service_title TEXT NOT NULL,
  frequency     TEXT NOT NULL,
  rooms_json    TEXT NOT NULL,
  addons_json   TEXT NOT NULL,
  date          TEXT NOT NULL,
  start_min     INTEGER NOT NULL,
  duration_min  INTEGER NOT NULL CHECK (duration_min > 0),
  status        TEXT NOT NULL CHECK (status IN ('confirmed','on_the_way','in_progress','completed','cancelled')),
  street        TEXT NOT NULL,
  city          TEXT NOT NULL,
  postcode      TEXT NOT NULL,
  access_method TEXT NOT NULL,
  access_notes  TEXT NOT NULL DEFAULT '',
  has_pets      INTEGER NOT NULL DEFAULT 0,
  notes         TEXT NOT NULL DEFAULT '',
  subtotal      REAL NOT NULL,
  discount      REAL NOT NULL,
  total         REAL NOT NULL,
  deposit_amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  paypal_order_id TEXT,
  paypal_capture_id TEXT,
  request_key   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_bookings_date ON bookings(date, status);
CREATE INDEX IF NOT EXISTS ix_bookings_customer ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS ix_bookings_cleaner ON bookings(cleaner_id, date);
-- Last line of defence against double booking, on top of the overlap check in scheduling.ts.
CREATE UNIQUE INDEX IF NOT EXISTS ux_cleaner_start ON bookings(cleaner_id, date, start_min) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS ux_customer_start ON bookings(customer_id, date, start_min) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS ux_request_key ON bookings(customer_id, request_key) WHERE request_key IS NOT NULL;

-- Cleaner working hours. A cleaner with no rows works full business hours. Once set, all 7 weekdays
-- are stored; a day off has start_min = end_min (a zero-length window).
CREATE TABLE IF NOT EXISTS cleaner_hours (
  cleaner_id INTEGER NOT NULL REFERENCES users(id),
  weekday    INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min  INTEGER NOT NULL,
  end_min    INTEGER NOT NULL,
  PRIMARY KEY (cleaner_id, weekday)
);

-- Days a cleaner is off (holiday, sick, appointments). Inclusive date range.
CREATE TABLE IF NOT EXISTS cleaner_time_off (
  id         INTEGER PRIMARY KEY,
  cleaner_id INTEGER NOT NULL REFERENCES users(id),
  start_date TEXT NOT NULL,
  end_date   TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_time_off_cleaner ON cleaner_time_off(cleaner_id, end_date);

-- Referrals: one row per referred customer (friend). Pending until the friend's first clean is completed.
CREATE TABLE IF NOT EXISTS referrals (
  id           INTEGER PRIMARY KEY,
  referrer_id  INTEGER NOT NULL REFERENCES users(id),
  friend_id    INTEGER NOT NULL UNIQUE REFERENCES users(id),
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','rewarded','void')),
  booking_ref  TEXT,
  note         TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  rewarded_at  TEXT
);
CREATE INDEX IF NOT EXISTS ix_referrals_referrer ON referrals(referrer_id, status);

-- Custom links made by an admin. With an owner it works like that person's own code; without one it is a campaign.
CREATE TABLE IF NOT EXISTS referral_links (
  id         INTEGER PRIMARY KEY,
  code       TEXT NOT NULL UNIQUE,
  label      TEXT NOT NULL,
  owner_id   INTEGER REFERENCES users(id),
  discount   REAL NOT NULL,
  active     INTEGER NOT NULL DEFAULT 1,
  clicks     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Customers who came through a campaign link (nobody to reward). Same one-discount rule as referrals.
CREATE TABLE IF NOT EXISTS campaign_uses (
  friend_id   INTEGER PRIMARY KEY REFERENCES users(id),
  link_id     INTEGER NOT NULL REFERENCES referral_links(id),
  discount    REAL NOT NULL,
  booking_ref TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Referral link opens, one total per user per day. Nothing about the visitor is stored.
CREATE TABLE IF NOT EXISTS referral_clicks (
  user_id INTEGER NOT NULL REFERENCES users(id),
  day     TEXT NOT NULL,
  clicks  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);

-- Account credit, as a ledger: the balance is the sum of amounts (+ earned or refunded, - spent).
CREATE TABLE IF NOT EXISTS credit_ledger (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  amount      REAL NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('referral_reward','used','refund','admin')),
  booking_ref TEXT,
  referral_id INTEGER,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_credit_user ON credit_ledger(user_id);

-- Customer reviews, one per completed clean. The cleaner is whoever is on the booking.
CREATE TABLE IF NOT EXISTS reviews (
  id         INTEGER PRIMARY KEY,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id),
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id       INTEGER PRIMARY KEY,
  at       TEXT NOT NULL DEFAULT (datetime('now')),
  actor_id INTEGER,
  action   TEXT NOT NULL,
  details  TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  type             TEXT NOT NULL CHECK (type IN ('mixed','female','male','deluxe')),
  floor            INTEGER NOT NULL DEFAULT 1,
  capacity         INTEGER NOT NULL,
  base_price_night REAL NOT NULL CHECK (base_price_night > 0),
  description      TEXT NOT NULL,
  features_json    TEXT NOT NULL DEFAULT '[]',
  active           INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS hostel_beds (
  id                 TEXT PRIMARY KEY,
  room_id            TEXT NOT NULL REFERENCES hostel_rooms(id) ON DELETE CASCADE,
  bed_number         TEXT NOT NULL,
  tier               TEXT NOT NULL CHECK (tier IN ('top','bottom')),
  bunk_group         TEXT NOT NULL,
  position_col       INTEGER NOT NULL DEFAULT 1,
  position_row       INTEGER NOT NULL DEFAULT 1,
  has_window_view    INTEGER NOT NULL DEFAULT 0,
  has_extra_storage  INTEGER NOT NULL DEFAULT 0,
  price_per_night    REAL NOT NULL CHECK (price_per_night > 0),
  features_json      TEXT NOT NULL DEFAULT '[]',
  active             INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS ix_hostel_beds_room ON hostel_beds(room_id);

CREATE TABLE IF NOT EXISTS hostel_bookings (
  id                INTEGER PRIMARY KEY,
  ref               TEXT NOT NULL UNIQUE,
  customer_id       INTEGER NOT NULL REFERENCES users(id),
  room_id           TEXT NOT NULL REFERENCES hostel_rooms(id),
  bed_id            TEXT NOT NULL REFERENCES hostel_beds(id),
  room_name         TEXT NOT NULL,
  bed_label         TEXT NOT NULL,
  check_in          TEXT NOT NULL,
  check_out         TEXT NOT NULL,
  nights            INTEGER NOT NULL CHECK (nights >= 1),
  guest_name        TEXT NOT NULL,
  guest_email       TEXT NOT NULL,
  guest_phone       TEXT NOT NULL,
  guest_gender      TEXT NOT NULL DEFAULT 'unspecified',
  eta               TEXT NOT NULL DEFAULT '14:00 - 18:00',
  special_requests  TEXT NOT NULL DEFAULT '',
  addons_json       TEXT NOT NULL DEFAULT '[]',
  subtotal          REAL NOT NULL,
  total             REAL NOT NULL,
  deposit_amount    REAL NOT NULL DEFAULT 0,
  payment_status    TEXT NOT NULL DEFAULT 'unpaid',
  status            TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','checked_in','checked_out','cancelled')),
  paypal_order_id   TEXT,
  paypal_capture_id TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_hostel_bookings_bed ON hostel_bookings(bed_id, check_in, check_out, status);
CREATE INDEX IF NOT EXISTS ix_hostel_bookings_customer ON hostel_bookings(customer_id);

-- Before/after photos and videos captured by cleaners in the staff app. One row per file; the file
-- itself lives on disk (see evidence.ts). Rows are never edited or deleted so there is always a
-- history to check. The stamp_* columns are the server's own copy of what is printed on the media.
CREATE TABLE IF NOT EXISTS job_media (
  id            INTEGER PRIMARY KEY,
  booking_id    INTEGER NOT NULL REFERENCES bookings(id),
  booking_ref   TEXT NOT NULL,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  phase         TEXT NOT NULL CHECK (phase IN ('before','after')),
  kind          TEXT NOT NULL CHECK (kind IN ('photo','video')),
  mime          TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL,
  sha256        TEXT NOT NULL,
  rel_path      TEXT NOT NULL,
  captured_at   TEXT NOT NULL,
  uploaded_at   TEXT NOT NULL DEFAULT (datetime('now')),
  stamp_name    TEXT NOT NULL,
  stamp_email   TEXT NOT NULL,
  stamp_address TEXT NOT NULL,
  device        TEXT NOT NULL DEFAULT '',
  ip            TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS ix_job_media_booking ON job_media(booking_id, phase);
CREATE INDEX IF NOT EXISTS ix_job_media_ref ON job_media(booking_ref);
`;

function migrate(db: DatabaseSync) {
  try {
    const cols = db.prepare("PRAGMA table_info(bookings)").all() as { name: string }[];
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has('deposit_amount')) {
      db.exec('ALTER TABLE bookings ADD COLUMN deposit_amount REAL NOT NULL DEFAULT 0;');
    }
    if (!colNames.has('payment_status')) {
      db.exec("ALTER TABLE bookings ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid';");
    }
    if (!colNames.has('paypal_order_id')) {
      db.exec('ALTER TABLE bookings ADD COLUMN paypal_order_id TEXT;');
    }
    if (!colNames.has('paypal_capture_id')) {
      db.exec('ALTER TABLE bookings ADD COLUMN paypal_capture_id TEXT;');
    }
    if (!colNames.has('referral_discount')) {
      db.exec('ALTER TABLE bookings ADD COLUMN referral_discount REAL NOT NULL DEFAULT 0;');
    }
    if (!colNames.has('credit_used')) {
      db.exec('ALTER TABLE bookings ADD COLUMN credit_used REAL NOT NULL DEFAULT 0;');
    }
    if (!colNames.has('started_at')) {
      db.exec('ALTER TABLE bookings ADD COLUMN started_at TEXT;');
    }
    const userCols = new Set((db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name));
    if (!userCols.has('referral_code')) {
      db.exec('ALTER TABLE users ADD COLUMN referral_code TEXT;');
    }
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ux_users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL;');
    // The discount promised when the friend booked (NULL on older rows: the standard amount).
    const refCols = new Set((db.prepare('PRAGMA table_info(referrals)').all() as { name: string }[]).map((c) => c.name));
    if (!refCols.has('discount')) {
      db.exec('ALTER TABLE referrals ADD COLUMN discount REAL;');
      db.exec('ALTER TABLE referrals ADD COLUMN link_id INTEGER;');
    }
  } catch (e) {
    console.warn('[db] Migration notice:', e);
  }
  try {
    const addonCols = new Set((db.prepare('PRAGMA table_info(addons)').all() as { name: string }[]).map((c) => c.name));
    if (!addonCols.has('unit')) {
      db.exec("ALTER TABLE addons ADD COLUMN unit TEXT NOT NULL DEFAULT 'item';");
      const wasHourly = addonCols.has('per_hour') && db.prepare("SELECT per_hour FROM addons WHERE id = 'ironing'").get() as { per_hour: number } | undefined;
      if (wasHourly && wasHourly.per_hour === 1) {
        db.prepare("UPDATE addons SET unit = 'hour' WHERE id = 'ironing'").run();
      } else {
        // Ironing used to be "one basket (up to 15 items)"; it is now booked by the hour.
        db.prepare(
          `UPDATE addons SET unit = 'hour', name = 'Ironing',
                  description = 'Clothes and linen pressed and hung. Choose how many hours.',
                  price = CASE WHEN price = 18 THEN 20 ELSE price END, duration_min = 60
            WHERE id = 'ironing'`,
        ).run();
      }
      // Inside windows used to be one flat price for the whole home; it is now priced per window.
      db.prepare(
        `UPDATE addons SET unit = 'window',
                description = 'Glass, frames and sills, streak-free. Priced per window.',
                price = 3, duration_min = 5
          WHERE id = 'windows'`,
      ).run();
    }
  } catch (e) {
    console.warn('[db] Add-on migration notice:', e);
  }
  try {
    // One-off: every hostel bed became £20 a night. user_version records that it ran, so prices changed in admin later are kept.
    const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
    if (version < 1) {
      db.exec('BEGIN IMMEDIATE; UPDATE hostel_beds SET price_per_night = 20; UPDATE hostel_rooms SET base_price_night = 20; PRAGMA user_version = 1; COMMIT;');
    }
  } catch (e) {
    if (db.isTransaction) db.exec('ROLLBACK');
    console.warn('[db] Hostel price migration notice:', e);
  }
}

function seed(db: DatabaseSync) {
  const serviceCount = db.prepare('SELECT COUNT(*) AS n FROM services').get() as { n: number };
  if (serviceCount.n === 0) {
    const ins = db.prepare(
      `INSERT INTO services (id, title, short, description, hourly_rate, min_hours, time_multiplier, icon, includes_json, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    SERVICE_SEED.forEach((s, i) =>
      ins.run(s.id, s.title, s.short, s.description, s.hourlyRate, s.minHours, s.timeMultiplier, s.icon, JSON.stringify(s.includes), i),
    );
    console.log(`[db] Seeded ${SERVICE_SEED.length} services`);
  }

  const addonCount = db.prepare('SELECT COUNT(*) AS n FROM addons').get() as { n: number };
  if (addonCount.n === 0) {
    const ins = db.prepare('INSERT INTO addons (id, name, description, price, duration_min, unit, sort) VALUES (?, ?, ?, ?, ?, ?, ?)');
    ADDON_SEED.forEach((a, i) => ins.run(a.id, a.name, a.description, a.price, a.durationMin, a.unit ?? 'item', i));
    console.log(`[db] Seeded ${ADDON_SEED.length} addons`);
  }

  // Admin account sync on boot when ADMIN_EMAIL is set.
  // ADMIN_PASSWORD is only used to create the admin (or when the admin email changes),
  // so a password changed later with "Forgot password?" survives restarts and redeploys.
  // To force the password back to ADMIN_PASSWORD, set ADMIN_PASSWORD_RESET=true for one restart.
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PASSWORD_RESET } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD && ADMIN_PASSWORD.length >= 8) {
    const cleanEmail = ADMIN_EMAIL.trim().toLowerCase();
    const existing = db.prepare('SELECT id, role FROM users WHERE email = ?').get(cleanEmail) as { id: number; role: string } | undefined;
    if (existing) {
      const setPassword = existing.role !== 'admin' || ADMIN_PASSWORD_RESET === 'true';
      if (setPassword) {
        db.prepare("UPDATE users SET name = ?, password_hash = ?, role = 'admin', active = 1 WHERE id = ?").run(
          ADMIN_NAME || 'Hoodie',
          hashPassword(ADMIN_PASSWORD),
          existing.id,
        );
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
        console.log(`[db] Set admin password from ADMIN_PASSWORD for ${cleanEmail}`);
      } else {
        db.prepare("UPDATE users SET name = ?, active = 1 WHERE id = ?").run(ADMIN_NAME || 'Hoodie', existing.id);
        console.log(`[db] Admin account ${cleanEmail} found; keeping its current password`);
      }
    } else {
      const anyAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
      if (anyAdmin) {
        db.prepare("UPDATE users SET name = ?, email = ?, password_hash = ?, active = 1 WHERE id = ?").run(
          ADMIN_NAME || 'Hoodie',
          cleanEmail,
          hashPassword(ADMIN_PASSWORD),
          anyAdmin.id,
        );
        console.log(`[db] Updated admin account to ${cleanEmail}`);
      } else {
        db.prepare("INSERT INTO users (role, name, email, password_hash) VALUES ('admin', ?, ?, ?)").run(
          ADMIN_NAME || 'Hoodie',
          cleanEmail,
          hashPassword(ADMIN_PASSWORD),
        );
        console.log(`[db] Created admin account for ${cleanEmail}`);
      }
    }
  } else if (!db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get()) {
    console.warn('[db] No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) and restart.');
  }

  // Optional demo cleaners so a fresh install can take bookings straight away.
  const cleanerCount = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'cleaner'").get() as { n: number };
  const demoPassword = process.env.DEMO_CLEANER_PASSWORD;
  if (cleanerCount.n === 0 && process.env.SEED_DEMO_CLEANERS === 'true' && demoPassword && demoPassword.length >= 8) {
    const ins = db.prepare("INSERT INTO users (role, name, email, phone, password_hash) VALUES ('cleaner', ?, ?, ?, ?)");
    const hash = hashPassword(demoPassword);
    ins.run('Maria Santos', 'maria@cleaners.test', '07700 900001', hash);
    ins.run('James Okafor', 'james@cleaners.test', '07700 900002', hash);
    console.log('[db] Seeded 2 demo cleaners');
  }

  // Seed Hostel Rooms & Bunk Beds
  const roomCount = db.prepare('SELECT COUNT(*) AS n FROM hostel_rooms').get() as { n: number };
  if (roomCount.n === 0) {
    const insRoom = db.prepare(
      `INSERT INTO hostel_rooms (id, name, slug, type, floor, capacity, base_price_night, description, features_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    HOSTEL_ROOMS_SEED.forEach((r) => {
      insRoom.run(r.id, r.name, r.slug, r.type, r.floor, r.capacity, r.basePriceNight, r.description, JSON.stringify(r.features));
    });

    const insBed = db.prepare(
      `INSERT INTO hostel_beds (id, room_id, bed_number, tier, bunk_group, position_col, position_row, has_window_view, has_extra_storage, price_per_night, features_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    HOSTEL_BEDS_SEED.forEach((b) => {
      insBed.run(
        b.id,
        b.roomId,
        b.bedNumber,
        b.tier,
        b.bunkGroup,
        b.positionCol,
        b.positionRow,
        b.hasWindowView ? 1 : 0,
        b.hasExtraStorage ? 1 : 0,
        b.pricePerNight,
        JSON.stringify(b.features),
      );
    });
    console.log(`[db] Seeded ${HOSTEL_ROOMS_SEED.length} hostel rooms & ${HOSTEL_BEDS_SEED.length} bunk beds`);
  } else {
    // Ensure clean compact bed codes for existing databases
    db.exec("UPDATE hostel_beds SET bed_number = REPLACE(REPLACE(bed_number, '-Upper', '-U'), '-Lower', '-L') WHERE bed_number LIKE '%-Upper' OR bed_number LIKE '%-Lower'");
  }
}

function open(): DatabaseSync {
  const file = resolveDbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  db.exec(SCHEMA);
  migrate(db);
  seed(db);
  console.log(`[db] Using ${file}`);
  return db;
}

const globalForDb = globalThis as unknown as { __hoodieDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (!globalForDb.__hoodieDb) globalForDb.__hoodieDb = open();
  return globalForDb.__hoodieDb;
}

/**
 * Runs fn inside BEGIN IMMEDIATE, which takes the database write lock up front.
 * Combined with synchronous node:sqlite calls, nothing else can write between
 * our availability check and our insert, in this process or any other.
 */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Error && /UNIQUE constraint failed/i.test(err.message);
}

export function audit(actorId: number | null, action: string, details = '') {
  getDb().prepare('INSERT INTO audit_log (actor_id, action, details) VALUES (?, ?, ?)').run(actorId, action, details.slice(0, 500));
}
