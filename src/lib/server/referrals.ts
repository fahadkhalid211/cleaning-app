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
    const taken = codeTaken(db, code);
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

const codeTaken = (db: DatabaseSync, code: string) =>
  !!db.prepare('SELECT 1 FROM users WHERE referral_code = ? UNION ALL SELECT 1 FROM referral_links WHERE code = ?').get(code, code);

/** What a code gives, whether it is someone's own code or a custom link. No referrer means a campaign. */
export function resolveCode(db: DatabaseSync, code: string | null): { referrer: Referrer | null; discount: number; linkId: number | null } | null {
  if (!code) return null;
  const link = db.prepare('SELECT id, owner_id AS ownerId, discount, active FROM referral_links WHERE code = ?').get(code) as
    | { id: number; ownerId: number | null; discount: number; active: number }
    | undefined;
  if (!link) {
    const referrer = findReferrer(db, code);
    return referrer ? { referrer, discount: REFERRAL.friendDiscount, linkId: null } : null;
  }
  if (!link.active) return null;
  if (link.ownerId === null) return { referrer: null, discount: link.discount, linkId: link.id };
  const owner = db.prepare('SELECT id, name, phone FROM users WHERE id = ? AND active = 1').get(link.ownerId) as Referrer | undefined;
  return owner ? { referrer: owner, discount: link.discount, linkId: link.id } : null;
}

/** The discount this customer has already been given, through either a referral or a campaign. */
function existingDiscount(db: DatabaseSync, userId: number) {
  const r = db.prepare('SELECT status, booking_ref, discount FROM referrals WHERE friend_id = ?').get(userId) as
    | { status: string; booking_ref: string | null; discount: number | null }
    | undefined;
  if (r) return { table: 'referrals' as const, pending: r.status === 'pending', bookingRef: r.booking_ref, discount: r.discount ?? REFERRAL.friendDiscount };
  const c = db.prepare('SELECT booking_ref, discount FROM campaign_uses WHERE friend_id = ?').get(userId) as
    | { booking_ref: string | null; discount: number }
    | undefined;
  if (!c) return null;
  // A campaign discount is spent once a clean is completed.
  const done = !!db.prepare("SELECT 1 FROM bookings WHERE customer_id = ? AND status = 'completed' LIMIT 1").get(userId);
  return { table: 'campaign_uses' as const, pending: !done, bookingRef: c.booking_ref, discount: c.discount };
}

/** Counts one opened link. The owner checking their own link doesn't count. */
export function recordClick(db: DatabaseSync, rawCode: unknown, visitorId: number | null) {
  const found = resolveCode(db, normalizeCode(rawCode));
  if (!found || (found.referrer && found.referrer.id === visitorId)) return;
  if (found.linkId) db.prepare('UPDATE referral_links SET clicks = clicks + 1 WHERE id = ?').run(found.linkId);
  const { referrer } = found;
  if (!referrer) return;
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
  const found = resolveCode(db, code);
  if (!found) return { valid: false as const, reason: 'invalid' as IneligibleReason };
  // Empty for a campaign link: there is nobody to name.
  const firstName = found.referrer?.name.split(' ')[0] ?? '';
  if (userId) {
    if (found.referrer?.id === userId) return { valid: false as const, reason: 'own_code' as IneligibleReason };
    const existing = existingDiscount(db, userId);
    if (existing) {
      return existing.pending
        ? { valid: true as const, code, firstName, amount: existing.discount }
        : { valid: false as const, reason: 'not_new' as IneligibleReason };
    }
    if (hasActiveOrDoneBookings(db, userId)) return { valid: false as const, reason: 'not_new' as IneligibleReason };
  }
  return { valid: true as const, code, firstName, amount: found.discount };
}

export interface DeductionPlan {
  referralDiscount: number;
  creditUsed: number;
  /** Reuse a discount already given, or record a new referral or campaign use. */
  referral:
    | { existing: 'referrals' | 'campaign_uses' }
    | { referrerId: number; discount: number; linkId: number | null }
    | { linkId: number; discount: number }
    | null;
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

  const existing = existingDiscount(db, customerId);
  let discount = 0;

  if (existing) {
    // Already referred: the discount follows the first booking that is still live.
    if (existing.pending) {
      const held = existing.bookingRef
        ? db.prepare("SELECT 1 FROM bookings WHERE ref = ? AND status <> 'cancelled'").get(existing.bookingRef)
        : null;
      if (!held && !hasActiveOrDoneBookings(db, customerId)) {
        plan.referral = { existing: existing.table };
        discount = existing.discount;
      } else if (rawCode) {
        plan.referralNote = 'already_referred';
      }
    } else if (rawCode) {
      plan.referralNote = 'not_new';
    }
  } else if (rawCode) {
    const found = resolveCode(db, normalizeCode(rawCode));
    const referrer = found?.referrer ?? null;
    const me = db.prepare('SELECT phone FROM users WHERE id = ?').get(customerId) as { phone: string };
    const street = normStreet(booking.street);
    const postcode = normPostcode(booking.postcode);
    const sameAddress = (userFilter: string, ...args: (string | number)[]) =>
      (
        db
          .prepare(`SELECT street, postcode FROM bookings WHERE ${userFilter} AND status <> 'cancelled'`)
          .all(...args) as { street: string; postcode: string }[]
      ).some((b) => normPostcode(b.postcode) === postcode && normStreet(b.street) === street);

    if (!found) plan.referralNote = 'invalid';
    else if (referrer && (referrer.id === customerId || (normPhone(me.phone) && normPhone(me.phone) === normPhone(referrer.phone)))) {
      plan.referralNote = 'own_code';
    } else if (hasActiveOrDoneBookings(db, customerId)) plan.referralNote = 'not_new';
    else if (referrer && sameAddress('customer_id = ?', referrer.id)) plan.referralNote = 'own_code';
    else if (sameAddress('referral_discount > 0')) plan.referralNote = 'household';
    else {
      discount = found.discount;
      plan.referral = referrer ? { referrerId: referrer.id, discount, linkId: found.linkId } : { linkId: found.linkId!, discount };
    }
  }

  if (plan.referral) {
    plan.referralDiscount = round2(Math.min(discount, remaining));
    remaining = round2(remaining - plan.referralDiscount);
  }

  const balance = creditBalance(db, customerId);
  if (balance > 0 && remaining > 0) plan.creditUsed = round2(Math.min(balance, remaining));
  return plan;
}

/** Records the referral and the credit spent, once the booking row exists. */
export function commitDeductions(db: DatabaseSync, customerId: number, ref: string, plan: DeductionPlan) {
  if (plan.referral) {
    const r = plan.referral;
    if ('existing' in r) {
      db.prepare(`UPDATE ${r.existing} SET booking_ref = ? WHERE friend_id = ?`).run(ref, customerId);
    } else if ('referrerId' in r) {
      db.prepare('INSERT INTO referrals (referrer_id, friend_id, booking_ref, discount, link_id) VALUES (?, ?, ?, ?, ?)').run(r.referrerId, customerId, ref, r.discount, r.linkId);
      audit(customerId, 'referral.joined', `${ref} referred by user ${r.referrerId}`);
    } else {
      db.prepare('INSERT INTO campaign_uses (friend_id, link_id, discount, booking_ref) VALUES (?, ?, ?, ?)').run(customerId, r.linkId, r.discount, ref);
      audit(customerId, 'campaign.joined', `${ref} through link ${r.linkId}`);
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
    db.prepare('UPDATE campaign_uses SET booking_ref = NULL WHERE friend_id = ? AND booking_ref = ?').run(b.customer_id, b.ref);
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
         (SELECT COALESCE(SUM(clicks), 0) FROM referral_clicks)
           + (SELECT COALESCE(SUM(clicks), 0) FROM referral_links WHERE owner_id IS NULL) AS clicks,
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
  const customLinks = db
    .prepare(
      `SELECT l.id, l.code, l.label, l.discount, l.active, l.clicks, u.name AS ownerName,
              (SELECT COUNT(*) FROM campaign_uses c WHERE c.link_id = l.id AND c.booking_ref IS NOT NULL)
              + (SELECT COUNT(*) FROM referrals r WHERE r.link_id = l.id AND r.booking_ref IS NOT NULL) AS booked
         FROM referral_links l LEFT JOIN users u ON u.id = l.owner_id
        ORDER BY l.id DESC`,
    )
    .all();
  return { referrals: rows, totals, links, customLinks, cleanersOwed, settings: REFERRAL };
}

export const MAX_LINK_DISCOUNT = 100;

/** A custom link: a campaign, or (with an owner's email) a chosen code for one customer or cleaner. */
export function createReferralLink(adminId: number, input: Record<string, unknown>) {
  const raw = typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{4,12}$/.test(raw)) throw new HttpError(400, 'The code must be 4 to 12 letters or numbers, with no spaces.', 'code');
  const label = typeof input.label === 'string' ? input.label.trim().slice(0, 60) : '';
  const discount = typeof input.discount === 'number' ? round2(input.discount) : NaN;
  if (!(discount >= 1 && discount <= MAX_LINK_DISCOUNT)) {
    throw new HttpError(400, `The discount must be between £1 and £${MAX_LINK_DISCOUNT}.`, 'discount');
  }
  const email = typeof input.ownerEmail === 'string' ? input.ownerEmail.trim() : '';
  transaction((db) => {
    let ownerId: number | null = null;
    if (email) {
      const owner = db
        .prepare("SELECT id FROM users WHERE email = ? COLLATE NOCASE AND role IN ('customer', 'cleaner') AND active = 1")
        .get(email) as { id: number } | undefined;
      if (!owner) throw new HttpError(404, 'No active customer or cleaner has that email.', 'ownerEmail');
      ownerId = owner.id;
    }
    if (codeTaken(db, raw)) throw new HttpError(409, 'That code is already in use.', 'code');
    db.prepare('INSERT INTO referral_links (code, label, owner_id, discount) VALUES (?, ?, ?, ?)').run(raw, label || raw, ownerId, discount);
    audit(adminId, 'referral.link_created', `${raw} £${discount}${ownerId ? ` for user ${ownerId}` : ''}`);
  });
}

/** Links are switched off rather than deleted, so their history stays. */
export function setReferralLinkActive(adminId: number, id: unknown, active: unknown) {
  if (typeof id !== 'number' || typeof active !== 'boolean') throw new HttpError(400, 'Invalid request.');
  transaction((db) => {
    const res = db.prepare('UPDATE referral_links SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
    if (!res.changes) throw new HttpError(404, 'Link not found.');
    audit(adminId, 'referral.link_updated', `link ${id} ${active ? 'on' : 'off'}`);
  });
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
