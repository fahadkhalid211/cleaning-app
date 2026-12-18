'use client';

import { useEffect, useState } from 'react';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateShort, formatTime } from '@/lib/dates';
import type { AvailabilitySaveResult, CleanerAvailability } from '@/lib/types';
import { Alert, Button, Card, Spinner } from '@/components/ui';
import { cx } from '@/components/styles';

type Request = <T>(url: string, init?: { method?: string; body?: unknown }) => Promise<T>;
type Draft = Pick<CleanerAvailability, 'days'> & { timeOff: { startDate: string; endDate: string; note: string }[] };

/** "Mon 14 Dec" */
function shortDate(date: string) {
  const p = formatDateShort(date);
  return `${p.weekday} ${p.day} ${p.month}`;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Weekly working hours + days off for one cleaner. Used by the cleaner themselves and by admin.
 * Nothing is saved until "Save availability"; saving may move upcoming jobs to other cleaners.
 */
export function AvailabilityEditor({
  endpoint,
  request = api,
  who = 'you',
  onSaved,
}: {
  endpoint: string;
  request?: Request;
  /** "you" on the cleaner's own page, or the cleaner's first name in admin. */
  who?: string;
  onSaved?: (r: AvailabilitySaveResult) => void;
}) {
  const [base, setBase] = useState<CleanerAvailability | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AvailabilitySaveResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [newOff, setNewOff] = useState({ startDate: '', endDate: '', note: '' });
  const [offError, setOffError] = useState<string | null>(null);

  useEffect(() => {
    request<CleanerAvailability>(endpoint).then(
      (a) => {
        setBase(a);
        setDraft({ days: a.days, timeOff: a.timeOff.map(({ startDate, endDate, note }) => ({ startDate, endDate, note })) });
      },
      (e: ApiError) => setError(e.message),
    );
  }, [endpoint, request]);

  if (!base || !draft) return error ? <Alert tone="error">{error}</Alert> : <Spinner label="Loading availability…" />;

  const b = base.business;
  const times: number[] = [];
  for (let t = b.dayStartMin; t <= b.dayEndMin; t += b.stepMin) times.push(t);
  // Monday first; only days cleaners can choose.
  const shownDays = [1, 2, 3, 4, 5, 6, 0].filter((d) => b.workingDays.includes(d));
  const you = who === 'you';

  const setDay = (weekday: number, patch: Partial<Draft['days'][number]>) =>
    setDraft((d) => d && { ...d, days: d.days.map((x) => (x.weekday === weekday ? { ...x, ...patch } : x)) });

  function addOff() {
    setOffError(null);
    const { startDate, endDate } = newOff;
    if (!startDate) return setOffError('Choose the first day off.');
    const end = endDate || startDate;
    if (end < startDate) return setOffError('The last day off can’t be before the first.');
    setDraft((d) => d && { ...d, timeOff: [...d.timeOff, { startDate, endDate: end, note: newOff.note.trim() }].sort((x, y) => x.startDate.localeCompare(y.startDate)) });
    setNewOff({ startDate: '', endDate: '', note: '' });
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError(null);
    setResult(null);
    try {
      const r = await request<AvailabilitySaveResult>(endpoint, { method: 'PUT', body: draft });
      setBase(r.availability);
      setDraft({ days: r.availability.days, timeOff: r.availability.timeOff.map(({ startDate, endDate, note }) => ({ startDate, endDate, note })) });
      setResult(r);
      onSaved?.(r);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setSaving(false);
    }
  }

  const select = 'min-h-11 rounded-xl border-2 border-line bg-white px-2 font-medium focus:outline-none focus:border-ink disabled:opacity-40';
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-semibold">Working hours</h3>
        <p className="mt-1 text-muted">
          {you ? 'New jobs are only given to you' : `New jobs only go to ${who}`} inside these hours. Untick a day to take it off every week. Sunday is off unless you tick it.
        </p>
        <ul className="mt-4 divide-y divide-line rounded-2xl ring-1 ring-line bg-white">
          {shownDays.map((wd) => {
            const d = draft.days.find((x) => x.weekday === wd)!;
            return (
              <li key={wd} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <label className="flex w-36 items-center gap-2.5 font-semibold">
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--color-brand-strong)]"
                    checked={d.working}
                    onChange={(e) => setDay(wd, { working: e.target.checked })}
                  />
                  {DAY_NAMES[wd]}
                </label>
                {d.working ? (
                  <span className="flex items-center gap-2">
                    <select aria-label={`${DAY_NAMES[wd]} start`} className={select} value={d.start} onChange={(e) => setDay(wd, { start: Number(e.target.value) })}>
                      {times.slice(0, -1).map((t) => (
                        <option key={t} value={t}>
                          {formatTime(t)}
                        </option>
                      ))}
                    </select>
                    <span className="text-muted">to</span>
                    <select aria-label={`${DAY_NAMES[wd]} finish`} className={select} value={d.end} onChange={(e) => setDay(wd, { end: Number(e.target.value) })}>
                      {times.slice(1).map((t) => (
                        <option key={t} value={t}>
                          {formatTime(t)}
                        </option>
                      ))}
                    </select>
                  </span>
                ) : (
                  <span className="text-muted">Day off</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="text-xl font-semibold">Time off</h3>
        <p className="mt-1 text-muted">Holidays, appointments or sick days. No jobs are given on these days.</p>
        {draft.timeOff.length > 0 && (
          <ul className="mt-4 space-y-2">
            {draft.timeOff.map((t, i) => (
              <li key={`${t.startDate}-${i}`} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-line">
                <CalendarOff className="size-5 shrink-0 text-brand-strong" aria-hidden />
                <span className="flex-1">
                  <span className="font-semibold">
                    {shortDate(t.startDate)}
                    {t.endDate !== t.startDate && ` – ${shortDate(t.endDate)}`}
                  </span>
                  {t.note && <span className="text-muted"> · {t.note}</span>}
                </span>
                <button
                  type="button"
                  className="flex size-9 items-center justify-center rounded-full hover:bg-danger-soft text-danger"
                  aria-label={`Remove time off from ${t.startDate}`}
                  onClick={() => setDraft((d) => d && { ...d, timeOff: d.timeOff.filter((_, n) => n !== i) })}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 grid gap-2 rounded-2xl bg-soft p-3 sm:grid-cols-[auto_auto_1fr_auto] sm:items-end">
          <label className="text-sm font-semibold">
            First day off
            <input type="date" min={today} className={cx(select, 'mt-1 block w-full px-3')} value={newOff.startDate} onChange={(e) => setNewOff({ ...newOff, startDate: e.target.value })} />
          </label>
          <label className="text-sm font-semibold">
            Last day off
            <input
              type="date"
              min={newOff.startDate || today}
              className={cx(select, 'mt-1 block w-full px-3')}
              value={newOff.endDate}
              onChange={(e) => setNewOff({ ...newOff, endDate: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            Note <span className="font-normal text-muted">(optional)</span>
            <input
              className={cx(select, 'mt-1 block w-full px-3')}
              maxLength={120}
              placeholder="e.g. Holiday"
              value={newOff.note}
              onChange={(e) => setNewOff({ ...newOff, note: e.target.value })}
            />
          </label>
          <Button variant="secondary" onClick={addOff}>
            <Plus className="size-4" aria-hidden /> Add
          </Button>
        </div>
        {offError && <p className="mt-2 text-sm font-medium text-danger">{offError}</p>}
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {result && (
        <div className="space-y-3">
          <Alert tone="success" title="Availability saved">
            {result.moved.length === 0
              ? 'No upcoming jobs needed to move.'
              : `${result.moved.length} upcoming job${result.moved.length === 1 ? '' : 's'} moved to another cleaner: ` +
                result.moved.map((m) => `${m.ref} (${shortDate(m.date)} ${formatTime(m.startMin)}) → ${m.to}`).join(', ')}
          </Alert>
          {result.unassigned.length > 0 && (
            <Alert tone="warn" title="Some jobs still need a cleaner">
              No other cleaner is free for{' '}
              {result.unassigned.map((m) => `${m.ref} (${shortDate(m.date)} ${formatTime(m.startMin)})`).join(', ')}.{' '}
              {you ? 'They stay with you for now. Please call the office so we can cover them.' : 'They stay with this cleaner until you reassign them in Bookings.'}
            </Alert>
          )}
        </div>
      )}

      <Button onClick={save} loading={saving} className={cx('w-full sm:w-auto')}>
        Save availability
      </Button>
    </div>
  );
}

/** Card wrapper for the cleaner's own dashboard. */
export function MyAvailabilityCard() {
  return (
    <Card className="p-5 sm:p-7">
      <h2 className="text-2xl font-semibold">My availability</h2>
      <p className="mt-1 mb-6 text-muted">Set the days and hours you work, and add any time off.</p>
      <AvailabilityEditor endpoint="/api/cleaner/availability" />
    </Card>
  );
}
