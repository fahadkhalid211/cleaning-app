import 'server-only';
import { audit, getDb } from './db';
import { HttpError } from './http';
import type { HostelBookingStatus, HostelBookingView, HostelRoomType, PaymentStatus } from '@/lib/types';

export type AdminHostelBooking = HostelBookingView & {
  staff: { id: number; name: string; email: string; phone: string; role: string };
};

export interface AdminHostelFilter {
  /** 'tonight' = staying on `today`, 'upcoming' = checking out on/after today. */
  range?: 'tonight' | 'upcoming' | 'all';
  status?: HostelBookingStatus;
  q?: string;
  today: string;
}

const STATUSES: HostelBookingStatus[] = ['confirmed', 'checked_in', 'checked_out', 'cancelled'];
const PAYMENTS: PaymentStatus[] = ['unpaid', 'deposit_paid', 'paid'];

interface Row {
  ref: string;
  room_id: string;
  room_name: string;
  room_type: HostelRoomType;
  bed_id: string;
  bed_label: string;
  tier: 'top' | 'bottom';
  check_in: string;
  check_out: string;
  nights: number;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  guest_gender: string;
  eta: string;
  special_requests: string;
  subtotal: number;
  addons_json: string;
  total: number;
  deposit_amount: number;
  payment_status: PaymentStatus;
  status: HostelBookingStatus;
  paypal_order_id: string | null;
  created_at: string;
  staff_id: number;
  staff_name: string;
  staff_email: string;
  staff_phone: string;
  staff_role: string;
}

export function listHostelBookingsForAdmin(f: AdminHostelFilter): AdminHostelBooking[] {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.range === 'tonight') {
    where.push('b.check_in <= ? AND b.check_out > ?', "b.status <> 'cancelled'");
    args.push(f.today, f.today);
  } else if (f.range === 'upcoming') {
    where.push('b.check_out >= ?');
    args.push(f.today);
  }
  if (f.status) {
    where.push('b.status = ?');
    args.push(f.status);
  }
  if (f.q) {
    where.push('(b.ref LIKE ? OR b.guest_name LIKE ? OR b.guest_email LIKE ? OR u.name LIKE ? OR b.room_name LIKE ?)');
    const like = `%${f.q}%`;
    args.push(like, like, like, like, like);
  }
  const order = f.range === 'all' ? 'b.check_in DESC' : 'b.check_in ASC';
  const rows = getDb()
    .prepare(
      `SELECT b.*, r.type AS room_type, bd.tier,
              u.id AS staff_id, u.name AS staff_name, u.email AS staff_email, u.phone AS staff_phone, u.role AS staff_role
         FROM hostel_bookings b
         JOIN hostel_rooms r ON r.id = b.room_id
         JOIN hostel_beds bd ON bd.id = b.bed_id
         JOIN users u ON u.id = b.customer_id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY ${order}, b.id DESC
        LIMIT 300`,
    )
    .all(...args) as unknown as Row[];

  return rows.map((r) => ({
    ref: r.ref,
    roomId: r.room_id,
    roomName: r.room_name,
    roomType: r.room_type,
    bedId: r.bed_id,
    bedLabel: r.bed_label,
    tier: r.tier,
    checkIn: r.check_in,
    checkOut: r.check_out,
    nights: r.nights,
    guestName: r.guest_name,
    guestEmail: r.guest_email,
    guestPhone: r.guest_phone,
    guestGender: r.guest_gender,
    eta: r.eta,
    specialRequests: r.special_requests,
    subtotal: r.subtotal,
    addons: JSON.parse(r.addons_json || '[]'),
    total: r.total,
    depositAmount: r.deposit_amount,
    paymentStatus: r.payment_status,
    status: r.status,
    paypalOrderId: r.paypal_order_id,
    createdAt: r.created_at,
    staff: { id: r.staff_id, name: r.staff_name, email: r.staff_email, phone: r.staff_phone, role: r.staff_role },
  }));
}

export function updateHostelBookingByAdmin(adminId: number, ref: string, body: Record<string, unknown>) {
  const db = getDb();
  const row = db.prepare('SELECT id, status, payment_status FROM hostel_bookings WHERE ref = ?').get(ref) as
    | { id: number; status: HostelBookingStatus; payment_status: PaymentStatus }
    | undefined;
  if (!row) throw new HttpError(404, 'Stay not found.');

  const changes: string[] = [];
  if (body.status !== undefined) {
    const status = body.status as HostelBookingStatus;
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
    if (status !== row.status) {
      db.prepare("UPDATE hostel_bookings SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, row.id);
      changes.push(`status ${row.status} → ${status}`);
    }
  }
  if (body.paymentStatus !== undefined) {
    const pay = body.paymentStatus as PaymentStatus;
    if (!PAYMENTS.includes(pay)) throw new HttpError(400, 'Unknown payment status.');
    if (pay !== row.payment_status) {
      db.prepare("UPDATE hostel_bookings SET payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(pay, row.id);
      changes.push(`payment ${row.payment_status} → ${pay}`);
    }
  }
  if (changes.length) audit(adminId, 'hostel_booking_updated', `${ref}: ${changes.join(', ')}`);
}

// ---------- Rooms & beds ----------

export interface AdminHostelBed {
  id: string;
  bedNumber: string;
  tier: 'top' | 'bottom';
  bunkGroup: string;
  pricePerNight: number;
  active: boolean;
  /** Guest name if someone is staying in this bed on `today`. */
  occupiedBy: string | null;
}

export interface AdminHostelRoom {
  id: string;
  name: string;
  type: HostelRoomType;
  floor: number;
  capacity: number;
  basePriceNight: number;
  active: boolean;
  beds: AdminHostelBed[];
  occupiedTonight: number;
  upcomingStays: number;
}

export function listHostelRoomsForAdmin(today: string): AdminHostelRoom[] {
  const db = getDb();
  const rooms = db.prepare('SELECT * FROM hostel_rooms ORDER BY floor, id').all() as unknown as {
    id: string;
    name: string;
    type: HostelRoomType;
    floor: number;
    capacity: number;
    base_price_night: number;
    active: number;
  }[];
  const beds = db
    .prepare('SELECT id, room_id, bed_number, tier, bunk_group, price_per_night, active FROM hostel_beds ORDER BY position_row, position_col, tier')
    .all() as unknown as {
    id: string;
    room_id: string;
    bed_number: string;
    tier: 'top' | 'bottom';
    bunk_group: string;
    price_per_night: number;
    active: number;
  }[];
  const tonight = new Map(
    (
      db
        .prepare(
          `SELECT bed_id, guest_name FROM hostel_bookings
            WHERE check_in <= ? AND check_out > ? AND status IN ('confirmed','checked_in')`,
        )
        .all(today, today) as unknown as { bed_id: string; guest_name: string }[]
    ).map((r) => [r.bed_id, r.guest_name]),
  );
  const upcoming = new Map(
    (
      db
        .prepare(
          `SELECT room_id, COUNT(*) AS n FROM hostel_bookings
            WHERE check_out > ? AND status IN ('confirmed','checked_in') GROUP BY room_id`,
        )
        .all(today) as unknown as { room_id: string; n: number }[]
    ).map((r) => [r.room_id, r.n]),
  );

  return rooms.map((r) => {
    const roomBeds = beds
      .filter((b) => b.room_id === r.id)
      .map((b) => ({
        id: b.id,
        bedNumber: b.bed_number,
        tier: b.tier,
        bunkGroup: b.bunk_group,
        pricePerNight: b.price_per_night,
        active: b.active === 1,
        occupiedBy: tonight.get(b.id) ?? null,
      }));
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      floor: r.floor,
      capacity: r.capacity,
      basePriceNight: r.base_price_night,
      active: r.active === 1,
      beds: roomBeds,
      occupiedTonight: roomBeds.filter((b) => b.occupiedBy).length,
      upcomingStays: upcoming.get(r.id) ?? 0,
    };
  });
}

function money(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) throw new HttpError(400, 'Enter a price between £0.01 and £1,000.');
  return Math.round(n * 100) / 100;
}

export function updateHostelRoomByAdmin(adminId: number, id: string, body: Record<string, unknown>) {
  const db = getDb();
  const room = db.prepare('SELECT id, name FROM hostel_rooms WHERE id = ?').get(id) as { id: string; name: string } | undefined;
  if (!room) throw new HttpError(404, 'Room not found.');
  const changes: string[] = [];
  if (body.basePriceNight !== undefined) {
    const p = money(body.basePriceNight);
    db.prepare('UPDATE hostel_rooms SET base_price_night = ? WHERE id = ?').run(p, id);
    changes.push(`from price £${p}`);
  }
  if (typeof body.active === 'boolean') {
    db.prepare('UPDATE hostel_rooms SET active = ? WHERE id = ?').run(body.active ? 1 : 0, id);
    changes.push(body.active ? 'opened' : 'closed');
  }
  if (changes.length) audit(adminId, 'hostel_room_updated', `${room.name}: ${changes.join(', ')}`);
}

export function updateHostelBedByAdmin(adminId: number, id: string, body: Record<string, unknown>) {
  const db = getDb();
  const bed = db.prepare('SELECT id, bed_number, room_id FROM hostel_beds WHERE id = ?').get(id) as
    | { id: string; bed_number: string; room_id: string }
    | undefined;
  if (!bed) throw new HttpError(404, 'Bed not found.');
  const changes: string[] = [];
  if (body.pricePerNight !== undefined) {
    const p = money(body.pricePerNight);
    db.prepare('UPDATE hostel_beds SET price_per_night = ? WHERE id = ?').run(p, id);
    changes.push(`price £${p}`);
  }
  if (typeof body.active === 'boolean') {
    db.prepare('UPDATE hostel_beds SET active = ? WHERE id = ?').run(body.active ? 1 : 0, id);
    changes.push(body.active ? 'available' : 'out of service');
  }
  if (changes.length) audit(adminId, 'hostel_bed_updated', `${bed.room_id} bed ${bed.bed_number}: ${changes.join(', ')}`);
}
