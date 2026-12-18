import 'server-only';
import { randomInt } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { REFERRAL } from '@/lib/config';
import { nowInBusinessTz } from '@/lib/dates';
import { audit, transaction } from './db';
import { HttpError } from './http';

/*
 * Referrals, by customers and cleaners.
 * - Every customer and cleaner gets a code (made on first use). A friend who books with it gets
 *   REFERRAL.friendDiscount off their first clean.
 * - When that friend's first clean is completed, the referrer gets REFERRAL.referrerReward
 *   in the credit ledger. For a customer that is account credit, which comes off their next
 *   booking automatically. For a cleaner it is money owed, until admin marks it paid.
 * - Guards: no self-referral (same account, phone or address), one first-clean discount
 *   per household, new customers only, and a monthly cap on rewards per referrer.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length >= 4 && code.length <= 12 ? code : null;
}

const normPhone = (p: string) => p.replace(/\D/g, '').slice(-10);
const normStreet = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const normPostcode = (p: string) => p.toUpperCase().replace(/\s/g, '');

/** The user's own code, created the first time it is needed. */
export function getOrCreateCode(db: DatabaseSync, userId: number): string {
  const row = db.prepare('SELECT name, referral_code FROM users WHERE id = ?').get(userId) as
    | { name: string; referral_code: string | null }
    | undefined;
  if (!row) throw new Error('User not found');
  if (row.referral_code) return row.referral_code;
  const stem = (row.name.split(' ')[0] || 'HOODIE').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'HOODIE';
  for (let attempt = 0; attempt < 20; attempt++) {
    const tail = Array.from({ length: attempt < 10 ? 3 : 5 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    const code = `${stem}${tail}`;
    const taken = db.prepare('SELECT 1 FROM users WHERE referral_code = ?').get(code);
    if (!taken) {
      db.prepare('UPDATE users SET referral_code = ? WHERE id = ? AND referral_code IS NULL').run(code, userId);
      return (db.prepare('SELECT referral_code FROM users WHERE id = ?').get(userId) as { referral_code: string }).referral_code;
    }
  }
  throw new Error('Could not create a referral code');
}

interface Referrer {
  id: number;
  name: string;
  phone: string;
}

export function findReferrer(db: DatabaseSync, code: string | null): Referrer | null {
  if (!code) return null;
  return (
    (db
      .prepare("SELECT id, name, phone FROM users WHERE referral_code = ? AND role IN ('customer', 'cleaner') AND active = 1")
      .get(code) as Referrer | undefined) ?? null
  );
}

/** Counts one opened link. The owner checking their own link doesn't count. */
export function recordClick(db: DatabaseSync, rawCode: unknown, visitorId: number | null) {
  const referrer = findReferrer(db, normalizeCode(rawCode));
  if (!referrer || referrer.id === visitorId) return;
  db.prepare(
    'INSERT INTO referral_clicks (user_id, day, clicks) VALUES (?, ?, 1) ON CONFLICT (user_id, day) DO UPDATE SET clicks = clicks + 1',
  ).run(referrer.id, nowInBusinessTz().date);
}

export function creditBalance(db: DatabaseSync, userId: number): number {
  const row = db.prepare('SELECT COALESCE(SUM(amount), 0) AS n FROM credit_ledger WHERE user_id = ?').get(userId) as { n: number };
  return Math.max(0, round2(row.n));
}

const hasActiveOrDoneBookings = (db: DatabaseSync, userId: number) =>
  !!db.prepare("SELECT 1 FROM bookings WHERE customer_id = ? AND status <> 'cancelled' LIMIT 1").get(userId);

export type IneligibleReason = 'invalid' | 'own_code' | 'not_new' | 'household' | 'already_referred';

export const REASON_TEXT: Record<IneligibleReason, string> = {
  invalid: "That referral code isn't valid.",
  own_code: "You can't use your own referral code.",
  not_new: 'Referral discounts are for a first clean only.',
  household: 'A referral discount has already been used at this address.',
  already_referred: 'Your account already has a referral discount waiting for your first clean.',
};

/** Read-only check used by the booking page before the booking is made. */
export function checkCode(db: DatabaseSync, rawCode: unknown, userId: number | null) {
  const code = normalizeCode(rawCode);
  const referrer = findReferrer(db, code);
  if (!referrer) return { valid: false as const, reason: 'invalid' as IneligibleReason };
  const firstName = referrer.name.split(' ')[0];
  if (userId) {
    if (referrer.id === userId) return { valid: false as const, reason: 'own_code' as IneligibleReason };
    const existing = db.prepare('SELECT status FROM referrals WHERE friend_id = ?').get(userId) as { status: string } | undefined;
    if (existing) {
      return existing.status === 'pending'
        ? { valid: true as const, code, firstName, amount: REFERRAL.friendDiscount }
        : { valid: false as const, reason: 'not_new' as IneligibleReason };
    }
    if (hasActiveOrDoneBookings(db, userId)) return { valid: false as const, reason: 'not_new' as IneligibleReason };
  }
  return { valid: true as const, code, firstName, amount: REFERRAL.friendDiscount };
}

export interface DeductionPlan {
  referralDiscount: number;
  creditUsed: number;
  /** Reuse an existing pending referral, or create one for this referrer. */
  referral: { existingId: number } | { referrerId: number } | null;
  referralNote: IneligibleReason | null;
}

/** Works out what comes off a new booking. Call inside the booking transaction, before the insert. */
export function planDeductions(
  db: DatabaseSync,
  customerId: number,
  booking: { total: number; street: string; postcode: string },
  rawCode: unknown,
): DeductionPlan {
  const plan: DeductionPlan = { referralDiscount: 0, creditUsed: 0, referral: null, referralNote: null };
  let remaining = booking.total;

  const existing = db.prepare('SELECT id, status, booking_ref FROM referrals WHERE friend_id = ?').get(customerId) as
    | { id: number; status: string; booking_ref: string | null }
    | undefined;

  if (existing) {
    // Already referred: the discount follows the first booking that is still live.
    if (existing.status === 'pending') {
      const held = existing.booking_ref
        ? db.prepare("SELECT 1 FROM bookings WHERE ref = ? AND status <> 'cancelled'").get(existing.booking_ref)
        : null;
      if (!held && !hasActiveOrDoneBookings(db, customerId)) {
        plan.referral = { existingId: existing.id };
      } else if (rawCode) {
        plan.referralNote = 'already_referred';
      }
    } else if (rawCode) {
      plan.referralNote = 'not_new';
    }
  } else if (rawCode) {
    const referrer = findReferrer(db, normalizeCode(rawCode));
    const me = db.prepare('SELECT phone FROM users WHERE id = ?').get(customerId) as { phone: string };
    const street = normStreet(booking.street);
    const postcode = normPostcode(booking.postcode);
    const sameAddress = (userFilter: string, ...args: (string | number)[]) =>
      (
        db
          .prepare(`SELECT street, postcode FROM bookings WHERE ${userFilter} AND status <> 'cancelled'`)
          .all(...args) as { street: string; postcode: string }[]
      ).some((b) => normPostcode(b.postcode) === postcode && normStreet(b.street) === street);

    if (!referrer) plan.referralNote = 'invalid';
    else if (referrer.id === customerId || (normPhone(me.phone) && normPhone(me.phone) === normPhone(referrer.phone))) {
      plan.referralNote = 'own_code';
    } else if (hasActiveOrDoneBookings(db, customerId)) plan.referralNote = 'not_new';
    else if (sameAddress('customer_id = ?', referrer.id)) plan.referralNote = 'own_code';
    else if (sameAddress('referral_discount > 0')) plan.referralNote = 'household';
    else plan.referral = { referrerId: referrer.id };
  }

  if (plan.referral) {
    plan.referralDiscount = round2(Math.min(REFERRAL.friendDiscount, remaining));
    remaining = round2(remaining - plan.referralDiscount);
  }

  const balance = creditBalance(db, customerId);
  if (balance > 0 && remaining > 0) plan.creditUsed = round2(Math.min(balance, remaining));
  return plan;
}

/** Records the referral and the credit spent, once the booking row exists. */
export function commitDeductions(db: DatabaseSync, customerId: number, ref: string, plan: DeductionPlan) {
  if (plan.referral) {
    if ('existingId' in plan.referral) {
      db.prepare('UPDATE referrals SET booking_ref = ? WHERE id = ?').run(ref, plan.referral.existingId);
    } else {
      db.prepare('INSERT INTO referrals (referrer_id, friend_id, booking_ref) VALUES (?, ?, ?)').run(plan.referral.referrerId, customerId, ref);
      audit(customerId, 'referral.joined', `${ref} referred by user ${plan.referral.referrerId}`);
    }
  }
  if (plan.creditUsed > 0) {
    db.prepare("INSERT INTO credit_ledger (user_id, amount, kind, booking_ref) VALUES (?, ?, 'used', ?)").run(customerId, -plan.creditUsed, ref);
  }
}

interface BookingMoney {
  id: number;
  ref: string;
  customer_id: number;
  total: number;
  credit_used?: number;
  referral_discount?: number;
}

/**
 * A cancelled booking gives back what it used: credit returns to the balance and the
 * referral discount is freed for the friend's next booking. The booking goes back to full price,
 * so restoring it later can't undercharge.
 */
export function releaseOnCancel(db: DatabaseSync, b: BookingMoney) {
  const credit = b.credit_used ?? 0;
  const disc = b.referral_discount ?? 0;
  if (credit > 0) {
    db.prepare("INSERT INTO credit_ledger (user_id, amount, kind, booking_ref) VALUES (?, ?, 'refund', ?)").run(b.customer_id, credit, b.ref);
  }
  if (disc > 0) {
    db.prepare("UPDATE referrals SET booking_ref = NULL WHERE friend_id = ? AND booking_ref = ? AND status = 'pending'").run(b.customer_id, b.ref);
  }
  if (credit > 0 || disc > 0) {
    db.prepare('UPDATE bookings SET credit_used = 0, referral_discount = 0, total = ? WHERE id = ?').run(round2(b.total + credit + disc), b.id);
  }
}

/** Called when a booking becomes completed: pays the referrer if this was the friend's first clean. */
export function rewardOnComplete(db: DatabaseSync, b: BookingMoney) {
  const ref = db
    .prepare("SELECT r.id, r.referrer_id, u.active FROM referrals r JOIN users u ON u.id = r.referrer_id WHERE r.friend_id = ? AND r.status = 'pending'")
    .get(b.customer_id) as { id: number; referrer_id: number; active: number } | undefined;
  if (!ref) return;
  if (!ref.active) {
    db.prepare("UPDATE referrals SET status = 'void', note = 'Referrer account closed' WHERE id = ?").run(ref.id);
    return;
  }
  const thisMonth = (
    db
      .prepare("SELECT COUNT(*) AS n FROM referrals WHERE referrer_id = ? AND status = 'rewarded' AND rewarded_at >= date('now', 'start of month')")
      .get(ref.referrer_id) as { n: number }
  ).n;
  if (thisMonth >= REFERRAL.monthlyRewardCap) {
    db.prepare("UPDATE referrals SET status = 'void', note = 'Monthly reward limit reached' WHERE id = ?").run(ref.id);
    audit(null, 'referral.capped', `referral ${ref.id} for ${b.ref}`);
    return;
  }
  db.prepare("UPDATE referrals SET status = 'rewarded', rewarded_at = datetime('now'), booking_ref = ? WHERE id = ?").run(b.ref, ref.id);
  db.prepare("INSERT INTO credit_ledger (user_id, amount, kind, booking_ref, referral_id) VALUES (?, ?, 'referral_reward', ?, ?)").run(
    ref.referrer_id,
    REFERRAL.referrerReward,
    b.ref,
    ref.id,
  );
  audit(null, 'referral.rewarded', `user ${ref.referrer_id} +${REFERRAL.referrerReward} for ${b.ref}`);
}

// ---------- Views ----------

export function referralSummary(db: DatabaseSync, userId: number) {
  const code = getOrCreateCode(db, userId);
  const friends = db
    .prepare(
      `SELECT u.name, r.status, r.created_at AS joinedAt, r.rewarded_at AS rewardedAt
         FROM referrals r JOIN users u ON u.id = r.friend_id
        WHERE r.referrer_id = ? ORDER BY r.id DESC LIMIT 50`,
    )
    .all(userId) as { name: string; status: 'pending' | 'rewarded' | 'void'; joinedAt: string; rewardedAt: string | null }[];
  const earned = (
    db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM credit_ledger WHERE user_id = ? AND kind = 'referral_reward'").get(userId) as { n: number }
  ).n;
  const clicks = (db.prepare('SELECT COALESCE(SUM(clicks), 0) AS n FROM referral_clicks WHERE user_id = ?').get(userId) as { n: number }).n;
  return {
    code,
    clicks,
    balance: creditBalance(db, userId),
    earned: round2(earned),
    friendDiscount: REFERRAL.friendDiscount,
    referrerReward: REFERRAL.referrerReward,
    // First name only: customers don't need to see their friends' full details.
    friends: friends.map((f) => ({ name: f.name.split(' ')[0], status: f.status, joinedAt: f.joinedAt, rewardedAt: f.rewardedAt })),
  };
}

export function listReferralsForAdmin(db: DatabaseSync) {
  const rows = db
    .prepare(
      `SELECT r.id, r.status, r.booking_ref AS bookingRef, r.note, r.created_at AS createdAt, r.rewarded_at AS rewardedAt,
              a.role AS referrerRole, a.id AS referrerId, a.name AS referrerName, a.email AS referrerEmail,
              f.id AS friendId, f.name AS friendName, f.email AS friendEmail
         FROM referrals r
         JOIN users a ON a.id = r.referrer_id
         JOIN users f ON f.id = r.friend_id
        ORDER BY r.id DESC LIMIT 500`,
    )
    .all();
  const totals = db
    .prepare(
      `SELECT
         (SELECT COALESCE(SUM(clicks), 0) FROM referral_clicks) AS clicks,
         (SELECT COUNT(*) FROM referrals) AS referrals,
         (SELECT COUNT(*) FROM referrals WHERE status = 'pending') AS pending,
         (SELECT COUNT(*) FROM referrals WHERE status = 'rewarded') AS rewarded,
         (SELECT COALESCE(SUM(amount), 0) FROM credit_ledger WHERE kind = 'referral_reward') AS rewardsPaid,
         (SELECT COALESCE(SUM(referral_discount), 0) FROM bookings WHERE status <> 'cancelled') AS friendDiscounts,
         (SELECT COALESCE(SUM(c.amount), 0) FROM credit_ledger c JOIN users u ON u.id = c.user_id WHERE u.role = 'customer') AS creditOutstanding`,
    )
    .get();
  const cleanersOwed = db
    .prepare(
      `SELECT u.id, u.name, ROUND(SUM(c.amount), 2) AS owed
         FROM credit_ledger c JOIN users u ON u.id = c.user_id
        WHERE u.role = 'cleaner' GROUP BY u.id HAVING owed > 0 ORDER BY u.name`,
    )
    .all();
  const links = db
    .prepare(
      `SELECT u.id, u.name, u.role, u.referral_code AS code, k.clicks,
              (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id = u.id) AS joined,
              (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id = u.id AND r.status = 'rewarded') AS rewarded
         FROM (SELECT user_id, SUM(clicks) AS clicks FROM referral_clicks GROUP BY user_id) k
         JOIN users u ON u.id = k.user_id
        ORDER BY k.clicks DESC, u.name LIMIT 100`,
    )
    .all();
  return { referrals: rows, totals, links, cleanersOwed, settings: REFERRAL };
}

/**
 * Clears what a cleaner is owed. The admin sends the amount they saw, so a double click or a
 * reward that arrived in the meantime can't be marked paid by mistake.
 */
export function markCleanerRewardsPaid(adminId: number, cleanerId: unknown, amount: unknown) {
  transaction((db) => {
    const cleaner =
      typeof cleanerId === 'number' && Number.isInteger(cleanerId)
        ? (db.prepare("SELECT id FROM users WHERE id = ? AND role = 'cleaner'").get(cleanerId) as { id: number } | undefined)
        : undefined;
    if (!cleaner) throw new HttpError(404, 'Cleaner not found.');
    const owed = creditBalance(db, cleaner.id);
    if (owed <= 0 || amount !== owed) throw new HttpError(409, 'The amount owed has changed. Refresh and check it again.');
    db.prepare("INSERT INTO credit_ledger (user_id, amount, kind, note) VALUES (?, ?, 'admin', 'Referral rewards paid')").run(cleaner.id, -owed);
    audit(adminId, 'referral.paid', `cleaner ${cleaner.id} ${owed}`);
  });
}
