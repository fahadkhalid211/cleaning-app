import 'server-only';
import type { DatabaseSync } from 'node:sqlite';
import type { CleanerReviews } from '@/lib/types';
import { audit, transaction } from './db';
import { HttpError } from './http';
import * as v from './validate';

/**
 * Customer reviews, one per completed clean. The review hangs off the booking, so it always counts
 * for whichever cleaner is on that booking, and only while the booking is marked completed.
 */

/** Creates the review, or replaces it if the customer changes their mind. */
export function saveReview(customerId: number, ref: unknown, body: Record<string, unknown>) {
  const rating = v.int(body.rating, 'rating', 'Stars', 1, 5);
  const comment = v.text(body.comment, 'comment', 'Comment', { max: 1000, optional: true });
  transaction((db) => {
    const row = db.prepare('SELECT id, customer_id, status FROM bookings WHERE ref = ?').get(String(ref)) as
      | { id: number; customer_id: number; status: string }
      | undefined;
    // Same 404 whether it doesn't exist or belongs to someone else.
    if (!row || row.customer_id !== customerId) throw new HttpError(404, 'Booking not found.');
    if (row.status !== 'completed') throw new HttpError(409, 'You can leave a review once the clean is finished.');
    db.prepare(
      `INSERT INTO reviews (booking_id, rating, comment) VALUES (?, ?, ?)
       ON CONFLICT(booking_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, updated_at = datetime('now')`,
    ).run(row.id, rating, comment);
    audit(customerId, 'review.save', `${String(ref)} ${rating}/5`);
  });
}

/** A cleaner's average and latest reviews. Customers are shown by first name only. */
export function reviewsForCleaner(db: DatabaseSync, cleanerId: number): CleanerReviews {
  const from = "FROM reviews r JOIN bookings b ON b.id = r.booking_id WHERE b.cleaner_id = ? AND b.status = 'completed'";
  const sum = db.prepare(`SELECT COUNT(*) AS count, AVG(r.rating) AS average ${from}`).get(cleanerId) as { count: number; average: number | null };
  const rows = db
    .prepare(
      `SELECT b.ref, b.date, b.service_title AS serviceTitle, r.rating, r.comment,
              (SELECT name FROM users WHERE id = b.customer_id) AS customer
         ${from} ORDER BY r.created_at DESC, r.id DESC LIMIT 100`,
    )
    .all(cleanerId) as unknown as CleanerReviews['reviews'];
  return { count: sum.count, average: sum.average, reviews: rows.map((r) => ({ ...r, customer: r.customer.split(' ')[0] })) };
}
