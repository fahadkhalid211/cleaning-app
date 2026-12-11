import 'server-only';
import type { DatabaseSync } from 'node:sqlite';
import { SCHEDULE } from '@/lib/config';
import { addDays, isValidDate, nowInBusinessTz } from '@/lib/dates';
import type { CleanerAvailability, AvailabilitySaveResult } from '@/lib/types';
import { audit, transaction } from './db';
import { HttpError } from './http';
import { cleanerOffReason, pickCleaner } from './scheduling';
import * as v from './validate';

/*
 * A cleaner's own availability: weekly working hours plus days off.
 * Booking assignment (scheduling.ts) only gives a job to a cleaner whose hours cover it.
 * Saving moves any upcoming jobs that no longer fit to another free cleaner.
 */

const STEP = 30;
const MAX_TIME_OFF = 60;

export function getAvailability(db: DatabaseSync, cleanerId: number): CleanerAvailability {
  const rows = db.prepare('SELECT weekday, start_min AS s, end_min AS e FROM cleaner_hours WHERE cleaner_id = ?').all(cleanerId) as {
    weekday: number;
    s: number;
    e: number;
  }[];
  const custom = rows.length > 0;
  const byDay = new Map(rows.map((r) => [r.weekday, r]));
  const days = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const r = byDay.get(weekday);
    const businessDay = SCHEDULE.workingDays.includes(weekday);
    if (!custom) return { weekday, working: businessDay, start: SCHEDULE.dayStartMin, end: SCHEDULE.dayEndMin };
    const working = !!r && r.e > r.s && businessDay;
    return { weekday, working, start: working ? r!.s : SCHEDULE.dayStartMin, end: working ? r!.e : SCHEDULE.dayEndMin };
  });
  const today = nowInBusinessTz().date;
  const timeOff = db
    .prepare('SELECT id, start_date AS startDate, end_date AS endDate, note FROM cleaner_time_off WHERE cleaner_id = ? AND end_date >= ? ORDER BY start_date')
    .all(cleanerId, today) as CleanerAvailability['timeOff'];
  return {
    custom,
    days,
    timeOff,
    business: { dayStartMin: SCHEDULE.dayStartMin, dayEndMin: SCHEDULE.dayEndMin, workingDays: [...SCHEDULE.workingDays], stepMin: STEP },
  };
}

function parseDays(raw: unknown) {
  if (!Array.isArray(raw) || raw.length !== 7) throw new HttpError(400, 'Please set hours for each day of the week.', 'days');
  const seen = new Set<number>();
  return raw.map((d: Record<string, unknown>) => {
    const weekday = v.int(d?.weekday, 'days', 'Day', 0, 6);
    if (seen.has(weekday)) throw new HttpError(400, 'Each day can only appear once.', 'days');
    seen.add(weekday);
    const working = d.working === true && SCHEDULE.workingDays.includes(weekday);
    if (!working) return { weekday, start: 0, end: 0 };
    const start = v.int(d.start, 'days', 'Start time', SCHEDULE.dayStartMin, SCHEDULE.dayEndMin);
    const end = v.int(d.end, 'days', 'Finish time', SCHEDULE.dayStartMin, SCHEDULE.dayEndMin);
    if (start % STEP || end % STEP) throw new HttpError(400, 'Times must be on the hour or half hour.', 'days');
    if (end - start < 60) throw new HttpError(400, 'Each working day needs at least one hour between start and finish.', 'days');
    return { weekday, start, end };
  });
}

function parseTimeOff(raw: unknown, today: string) {
  if (!Array.isArray(raw)) throw new HttpError(400, 'Time off is not valid.', 'timeOff');
  if (raw.length > MAX_TIME_OFF) throw new HttpError(400, `You can list up to ${MAX_TIME_OFF} periods of time off.`, 'timeOff');
  const latest = addDays(today, 366);
  return raw.map((t: Record<string, unknown>) => {
    const startDate = t?.startDate;
    const endDate = t?.endDate;
    if (!isValidDate(startDate) || !isValidDate(endDate)) throw new HttpError(400, 'Please choose a first and last day off.', 'timeOff');
    if (endDate < startDate) throw new HttpError(400, 'The last day off can’t be before the first.', 'timeOff');
    if (endDate < today) throw new HttpError(400, 'Time off must be today or later.', 'timeOff');
    if (endDate > latest) throw new HttpError(400, 'Time off can be set up to a year ahead.', 'timeOff');
    return { startDate, endDate, note: v.text(t.note, 'timeOff', 'Note', { max: 120, optional: true }) };
  });
}

/** Saves weekly hours and upcoming time off, then moves jobs that no longer fit. */
export function saveAvailability(actorId: number, cleanerId: number, body: Record<string, unknown>): AvailabilitySaveResult {
  const today = nowInBusinessTz().date;
  const days = parseDays(body.days);
  const timeOff = parseTimeOff(body.timeOff, today);

  return transaction((db) => {
    const cleaner = db.prepare("SELECT id, name FROM users WHERE id = ? AND role = 'cleaner'").get(cleanerId) as { id: number; name: string } | undefined;
    if (!cleaner) throw new HttpError(404, 'Cleaner not found.');

    db.prepare('DELETE FROM cleaner_hours WHERE cleaner_id = ?').run(cleanerId);
    const ins = db.prepare('INSERT INTO cleaner_hours (cleaner_id, weekday, start_min, end_min) VALUES (?, ?, ?, ?)');
    for (const d of days) ins.run(cleanerId, d.weekday, d.start, d.end);

    // Past time off stays as a record; the editor manages today onwards.
    db.prepare('DELETE FROM cleaner_time_off WHERE cleaner_id = ? AND end_date >= ?').run(cleanerId, today);
    const insOff = db.prepare('INSERT INTO cleaner_time_off (cleaner_id, start_date, end_date, note) VALUES (?, ?, ?, ?)');
    for (const t of timeOff) insOff.run(cleanerId, t.startDate, t.endDate, t.note);

    // Upcoming jobs that now fall outside this cleaner's hours or on a day off.
    const jobs = db
      .prepare(
        `SELECT id, ref, date, start_min, duration_min FROM bookings
          WHERE cleaner_id = ? AND date >= ? AND status = 'confirmed'
          ORDER BY date, start_min`,
      )
      .all(cleanerId, today) as { id: number; ref: string; date: string; start_min: number; duration_min: number }[];

    const moved: AvailabilitySaveResult['moved'] = [];
    const unassigned: AvailabilitySaveResult['unassigned'] = [];
    for (const j of jobs) {
      if (!cleanerOffReason(db, cleanerId, j.date, j.start_min, j.duration_min)) continue;
      const to = pickCleaner(db, j.date, j.start_min, j.duration_min, { excludeBookingId: j.id, avoid: cleanerId });
      if (to) {
        db.prepare("UPDATE bookings SET cleaner_id = ?, updated_at = datetime('now') WHERE id = ?").run(to, j.id);
        const name = (db.prepare('SELECT name FROM users WHERE id = ?').get(to) as { name: string }).name;
        moved.push({ ref: j.ref, date: j.date, startMin: j.start_min, to: name });
        audit(actorId, 'availability.reassign', `${j.ref} cleaner ${cleanerId} -> ${to}`);
      } else {
        // Nobody else is free: it stays with this cleaner and the admin must sort it out.
        unassigned.push({ ref: j.ref, date: j.date, startMin: j.start_min });
        audit(actorId, 'availability.conflict', `${j.ref} cleaner ${cleanerId} off, no one free`);
      }
    }

    audit(
      actorId,
      'availability.save',
      `cleaner ${cleanerId}: ${days.filter((d) => d.end > d.start).length} working days, ${timeOff.length} time off, moved ${moved.length}, stuck ${unassigned.length}`,
    );
    return { availability: getAvailability(db, cleanerId), moved, unassigned };
  });
}
