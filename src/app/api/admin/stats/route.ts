import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/auth';
import { getDb } from '@/lib/server/db';
import { route } from '@/lib/server/http';
import { nowInBusinessTz } from '@/lib/dates';

export const GET = route(async () => {
  await requireUser('admin');
  const db = getDb();
  const today = nowInBusinessTz().date;
  const month = today.slice(0, 7);
  const count = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  return NextResponse.json({
    today,
    jobsToday: count("SELECT COUNT(*) AS n FROM bookings WHERE date = ? AND status <> 'cancelled'", today),
    upcoming: count("SELECT COUNT(*) AS n FROM bookings WHERE date > ? AND status = 'confirmed'", today),
    revenueMonth: count("SELECT COALESCE(SUM(total), 0) AS n FROM bookings WHERE substr(date, 1, 7) = ? AND status <> 'cancelled'", month),
    activeCleaners: count("SELECT COUNT(*) AS n FROM users WHERE role = 'cleaner' AND active = 1"),
    customers: count("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
    recent: db.prepare('SELECT at, action, details FROM audit_log ORDER BY id DESC LIMIT 15').all(),
    hostel: {
      stayingTonight: count(
        "SELECT COUNT(*) AS n FROM hostel_bookings WHERE check_in <= ? AND check_out > ? AND status IN ('confirmed','checked_in')",
        today,
        today,
      ),
      bedsInService: count(
        'SELECT COUNT(*) AS n FROM hostel_beds b JOIN hostel_rooms r ON r.id = b.room_id WHERE b.active = 1 AND r.active = 1',
      ),
      arrivalsToday: count("SELECT COUNT(*) AS n FROM hostel_bookings WHERE check_in = ? AND status = 'confirmed'", today),
      departuresToday: count(
        "SELECT COUNT(*) AS n FROM hostel_bookings WHERE check_out = ? AND status IN ('confirmed','checked_in')",
        today,
      ),
      upcoming: count("SELECT COUNT(*) AS n FROM hostel_bookings WHERE check_in > ? AND status = 'confirmed'", today),
      unpaid: count(
        "SELECT COUNT(*) AS n FROM hostel_bookings WHERE check_out > ? AND status IN ('confirmed','checked_in') AND payment_status <> 'paid'",
        today,
      ),
      revenueMonth: count(
        "SELECT COALESCE(SUM(total), 0) AS n FROM hostel_bookings WHERE substr(check_in, 1, 7) = ? AND status <> 'cancelled'",
        month,
      ),
      next: db
        .prepare(
          `SELECT b.ref, b.guest_name AS guestName, b.room_name AS roomName, b.bed_label AS bedLabel,
                  b.check_in AS checkIn, b.check_out AS checkOut, b.status, b.payment_status AS paymentStatus, b.total
             FROM hostel_bookings b
            WHERE b.check_out > ? AND b.status IN ('confirmed','checked_in')
            ORDER BY b.check_in ASC, b.id ASC
            LIMIT 8`,
        )
        .all(today),
    },
  });
});
