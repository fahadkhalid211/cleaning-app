import 'server-only';
import type { DatabaseSync } from 'node:sqlite';
import { SCHEDULE } from '@/lib/config';
import { addDays, dayOfWeek, daysBetween, isValidDate, nowInBusinessTz } from '@/lib/dates';
import type { Slot } from '@/lib/types';
import { HttpError } from './http';

// How double booking is prevented:
//  1. A cleaner is "busy" from a job's start until its end plus a travel buffer.
//  2. A new job only goes to a cleaner who is working that day (their weekly hours,
//     not on time off), whose hours cover the whole job, and who has no overlapping
//     busy period.
//  3. The check and the insert run inside one BEGIN IMMEDIATE transaction
//     (see db.ts), so two customers clicking at the same moment are handled
//     strictly one after the other; the second one sees the first's booking.
//  4. Unique indexes on (cleaner, date, start) and (customer, date, start)
//     reject anything that somehow slips past steps 1–3.

interface Busy {
  cleanerId: number;
  start: number;
  end: number;
}

export function bookableWindow() {
  const today = nowInBusinessTz().date;
  return { first: addDays(today, 1), last: addDays(today, SCHEDULE.horizonDays) };
}

/** Every weekday a cleaner may work: the normal days plus the opt-in ones. */
export const POSSIBLE_DAYS: readonly number[] = [...SCHEDULE.workingDays, ...SCHEDULE.optionalDays];

/** Weekdays to offer customers: the normal days, plus opt-in days at least one active cleaner works. */
export function openWeekdays(db: DatabaseSync): number[] {
  const chosen = new Set(
    (
      db
        .prepare(
          `SELECT DISTINCT h.weekday AS d FROM cleaner_hours h JOIN users u ON u.id = h.cleaner_id
            WHERE u.role = 'cleaner' AND u.active = 1 AND h.end_min > h.start_min`,
        )
        .all() as { d: number }[]
    ).map((r) => r.d),
  );
  return [...SCHEDULE.workingDays, ...SCHEDULE.optionalDays.filter((d) => chosen.has(d))];
}

/** Throws a friendly error if customers can't book on this date. */
export function assertBookableDate(date: unknown): asserts date is string {
  if (!isValidDate(date)) throw new HttpError(400, 'Please choose a date.', 'date');
  const { first, last } = bookableWindow();
  if (daysBetween(first, date) < 0) throw new HttpError(400, 'The earliest you can book is tomorrow.', 'date');
  if (daysBetween(date, last) < 0) throw new HttpError(400, `You can book up to ${SCHEDULE.horizonDays} days ahead.`, 'date');
  if (!POSSIBLE_DAYS.includes(dayOfWeek(date))) throw new HttpError(400, 'We are closed on that day. Please choose another date.', 'date');
}

export function candidateStarts(durationMin: number): number[] {
  const starts: number[] = [];
  for (let t = SCHEDULE.dayStartMin; t + durationMin <= SCHEDULE.dayEndMin; t += SCHEDULE.slotStepMin) starts.push(t);
  return starts;
}

function activeCleanerIds(db: DatabaseSync): number[] {
  return (db.prepare("SELECT id FROM users WHERE role = 'cleaner' AND active = 1 ORDER BY id").all() as { id: number }[]).map((r) => r.id);
}

/** The hours a cleaner works on one date, or null if they're off. */
export type WorkWindow = { start: number; end: number } | null;

/**
 * Each cleaner's working window for a date. No saved hours = full business hours on
 * normal working days; opt-in days (Sunday) only count once a cleaner has chosen them. Saved hours are clamped to business hours. Time off wins over everything.
 */
export function workWindows(db: DatabaseSync, date: string, cleanerIds: number[]): Map<number, WorkWindow> {
  const weekday = dayOfWeek(date);
  const possible = POSSIBLE_DAYS.includes(weekday);
  const normalDay = SCHEDULE.workingDays.includes(weekday);
  const custom = new Set(
    (db.prepare('SELECT DISTINCT cleaner_id AS id FROM cleaner_hours').all() as { id: number }[]).map((r) => r.id),
  );
  const hours = new Map(
    (
      db.prepare('SELECT cleaner_id AS id, start_min AS s, end_min AS e FROM cleaner_hours WHERE weekday = ?').all(weekday) as {
        id: number;
        s: number;
        e: number;
      }[]
    ).map((r) => [r.id, r]),
  );
  const off = new Set(
    (db.prepare('SELECT cleaner_id AS id FROM cleaner_time_off WHERE start_date <= ? AND end_date >= ?').all(date, date) as { id: number }[]).map(
      (r) => r.id,
    ),
  );
  const out = new Map<number, WorkWindow>();
  for (const id of cleanerIds) {
    if (!possible || off.has(id)) {
      out.set(id, null);
      continue;
    }
    if (!custom.has(id)) {
      out.set(id, normalDay ? { start: SCHEDULE.dayStartMin, end: SCHEDULE.dayEndMin } : null);
      continue;
    }
    const h = hours.get(id);
    const start = Math.max(h?.s ?? 0, SCHEDULE.dayStartMin);
    const end = Math.min(h?.e ?? 0, SCHEDULE.dayEndMin);
    out.set(id, h && end > start ? { start, end } : null);
  }
  return out;
}

function busyOn(db: DatabaseSync, date: string, excludeBookingId?: number): Busy[] {
  const rows = db
    .prepare(
      `SELECT cleaner_id AS cleanerId, start_min AS start, start_min + duration_min AS end
         FROM bookings
        WHERE date = ? AND status <> 'cancelled' AND id <> ?`,
    )
    .all(date, excludeBookingId ?? -1) as unknown as Busy[];
  return rows;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd + SCHEDULE.bufferMin && bStart < aEnd + SCHEDULE.bufferMin;

function freeCleaners(cleaners: number[], busy: Busy[], windows: Map<number, WorkWindow>, start: number, duration: number): number[] {
  const end = start + duration;
  return cleaners.filter((id) => {
    const w = windows.get(id);
    if (!w || start < w.start || end > w.end) return false;
    return !busy.some((b) => b.cleanerId === id && overlaps(start, end, b.start, b.end));
  });
}

export function availability(db: DatabaseSync, date: string, durationMin: number, excludeBookingId?: number): Slot[] {
  const cleaners = activeCleanerIds(db);
  const busy = busyOn(db, date, excludeBookingId);
  const windows = workWindows(db, date, cleaners);
  return candidateStarts(durationMin).map((startMin) => ({
    startMin,
    available: freeCleaners(cleaners, busy, windows, startMin, durationMin).length > 0,
  }));
}

/**
 * Picks a free cleaner for the slot, or null if the slot is full.
 * MUST be called inside transaction() so the answer can't go stale before the insert.
 */
export function pickCleaner(
  db: DatabaseSync,
  date: string,
  startMin: number,
  durationMin: number,
  opts: { excludeBookingId?: number; prefer?: number; avoid?: number } = {},
): number | null {
  if (!candidateStarts(durationMin).includes(startMin)) return null;
  const busy = busyOn(db, date, opts.excludeBookingId);
  const cleaners = activeCleanerIds(db).filter((id) => id !== opts.avoid);
  const free = freeCleaners(cleaners, busy, workWindows(db, date, cleaners), startMin, durationMin);
  if (free.length === 0) return null;
  if (opts.prefer && free.includes(opts.prefer)) return opts.prefer;
  // Spread work fairly: the cleaner with the fewest minutes booked that day.
  const load = (id: number) => busy.filter((b) => b.cleanerId === id).reduce((s, b) => s + (b.end - b.start), 0);
  return free.sort((a, b) => load(a) - load(b) || a - b)[0];
}

/** For admin re-assignment: is this specific cleaner working and free for this booking's time? */
export function isCleanerFree(db: DatabaseSync, cleanerId: number, date: string, startMin: number, durationMin: number, excludeBookingId: number) {
  const busy = busyOn(db, date, excludeBookingId);
  return freeCleaners([cleanerId], busy, workWindows(db, date, [cleanerId]), startMin, durationMin).length === 1;
}

/** Why a cleaner can't take a job: used for clearer admin errors. */
export function cleanerOffReason(db: DatabaseSync, cleanerId: number, date: string, startMin: number, durationMin: number): string | null {
  const w = workWindows(db, date, [cleanerId]).get(cleanerId);
  if (!w) return 'That cleaner is not working that day.';
  if (startMin < w.start || startMin + durationMin > w.end) return 'That job falls outside the cleaner\'s working hours.';
  return null;
}
