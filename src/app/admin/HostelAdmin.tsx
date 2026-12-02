'use client';

import { useCallback, useEffect, useState } from 'react';
import { BedDouble, LogIn, LogOut, Search, XCircle } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/config';
import { formatDateLong } from '@/lib/dates';
import type { HostelBookingStatus, HostelBookingView, PaymentStatus } from '@/lib/types';
import { Alert, Badge, Button, Card, cx, Modal, Spinner } from '@/components/ui';

type Call = <T>(url: string, init?: { method?: string; body?: unknown }) => Promise<T>;

type AdminHostelBooking = HostelBookingView & {
  staff: { id: number; name: string; email: string; phone: string; role: string };
};

interface AdminBed {
  id: string;
  bedNumber: string;
  tier: 'top' | 'bottom';
  bunkGroup: string;
  pricePerNight: number;
  active: boolean;
  occupiedBy: string | null;
}

interface AdminRoom {
  id: string;
  name: string;
  type: string;
  floor: number;
  capacity: number;
  basePriceNight: number;
  active: boolean;
  beds: AdminBed[];
  occupiedTonight: number;
  upcomingStays: number;
}

const selectClass =
  'min-h-11 rounded-[10px] border-2 border-line bg-white px-3 font-medium focus:outline-none focus:border-brand-strong';

const STATUS: Record<HostelBookingStatus, { label: string; tone: 'brand' | 'success' | 'neutral' | 'danger' }> = {
  confirmed: { label: 'Booked', tone: 'brand' },
  checked_in: { label: 'Checked in', tone: 'success' },
  checked_out: { label: 'Checked out', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};
const PAYMENT: Record<PaymentStatus, string> = { unpaid: 'Unpaid', deposit_paid: 'Deposit paid', paid: 'Paid in full' };

export function HostelAdmin({ call }: { call: Call }) {
  const [view, setView] = useState<'stays' | 'rooms'>('stays');
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Staff hostel</h1>
        <div className="inline-flex rounded-full bg-white p-1 border border-line">
          {(['stays', 'rooms'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cx('rounded-full px-4 py-2 font-semibold', view === v ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
            >
              {v === 'stays' ? 'Stays & bookings' : 'Rooms & beds'}
            </button>
          ))}
        </div>
      </div>
      {view === 'stays' ? <Stays call={call} /> : <Rooms call={call} />}
    </div>
  );
}

// ---------- Stays ----------

function Stays({ call }: { call: Call }) {
  const [rows, setRows] = useState<AdminHostelBooking[] | null>(null);
  const [filter, setFilter] = useState({ range: 'upcoming', status: '', q: '' });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState<AdminHostelBooking | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ range: filter.range });
    if (filter.status) p.set('status', filter.status);
    if (filter.q.trim()) p.set('q', filter.q.trim());
    call<{ bookings: AdminHostelBooking[] }>(`/api/admin/hostel/bookings?${p}`).then(
      (r) => setRows(r.bookings),
      (e: ApiError) => setError(e.message),
    );
  }, [call, filter]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function patch(ref: string, body: Record<string, unknown>, msg: string) {
    setError(null);
    try {
      await call(`/api/admin/hostel/bookings/${ref}`, { method: 'PATCH', body });
      setNotice(msg);
      setOpen(null);
      load();
    } catch (e) {
      setError((e as ApiError).message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted" aria-hidden />
          <input
            aria-label="Search stays"
            placeholder="Ref, staff name, email, room"
            value={filter.q}
            onChange={(e) => setFilter({ ...filter, q: e.target.value })}
            className={cx(selectClass, 'pl-9 w-64')}
            maxLength={60}
          />
        </div>
        <select aria-label="Dates" className={selectClass} value={filter.range} onChange={(e) => setFilter({ ...filter, range: e.target.value })}>
          <option value="tonight">Staying tonight</option>
          <option value="upcoming">Current & upcoming</option>
          <option value="all">All dates</option>
        </select>
        <select aria-label="Status" className={selectClass} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="">Any status</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {!rows ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Card className="p-8 text-center text-muted">No stays match.</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-soft text-muted text-[0.9rem]">
              <tr>
                <th className="px-4 py-3 font-semibold">Dates</th>
                <th className="px-4 py-3 font-semibold">Staff member</th>
                <th className="px-4 py-3 font-semibold">Room & bed</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((b) => (
                <tr key={b.ref} className="align-top">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-semibold">
                      {b.checkIn} → {b.checkOut}
                    </p>
                    <p className="text-muted">
                      {b.nights} night{b.nights === 1 ? '' : 's'} · {b.ref}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{b.staff.name}</p>
                    <p className="text-muted">{b.staff.phone || b.staff.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{b.roomName}</p>
                    <p className="text-muted">Bed {b.bedLabel}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="font-semibold tabular-nums">{formatMoney(b.total)}</p>
                    <span
                      className={cx(
                        'text-xs block',
                        b.paymentStatus === 'paid' ? 'font-semibold text-emerald-600' : b.paymentStatus === 'deposit_paid' ? 'text-blue-600' : 'text-muted',
                      )}
                    >
                      {b.paymentStatus === 'deposit_paid' ? `Deposit ${formatMoney(b.depositAmount)}` : PAYMENT[b.paymentStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setOpen(b)}>
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <StayModal key={open?.ref} stay={open} onClose={() => setOpen(null)} onPatch={patch} />
    </div>
  );
}

function StayModal({
  stay,
  onClose,
  onPatch,
}: {
  stay: AdminHostelBooking | null;
  onClose: () => void;
  onPatch: (ref: string, body: Record<string, unknown>, msg: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentStatus>(stay?.paymentStatus ?? 'unpaid');
  if (!stay) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;

  const run = async (key: string, body: Record<string, unknown>, msg: string) => {
    setBusy(key);
    await onPatch(stay.ref, body, msg);
    setBusy(null);
  };

  return (
    <Modal open onClose={onClose} title={`Stay ${stay.ref}`} wide>
      <div className="grid sm:grid-cols-2 gap-4">
        <Info label="Staff member" value={`${stay.staff.name} · ${stay.staff.email}`} />
        <Info label="Phone" value={stay.guestPhone || stay.staff.phone || '–'} />
        <Info label="Room" value={`${stay.roomName} · Bed ${stay.bedLabel}`} />
        <Info label="Dates" value={`${formatDateLong(stay.checkIn)} → ${formatDateLong(stay.checkOut)} (${stay.nights} nights)`} />
        <Info label="Arrival time" value={stay.eta || '–'} />
        <Info label="Extras" value={stay.addons.length ? stay.addons.map((a) => a.name).join(', ') : 'None'} />
        <Info label="Total" value={`${formatMoney(stay.total)} (deposit ${formatMoney(stay.depositAmount)})`} />
        <Info label="Status" value={STATUS[stay.status].label} />
      </div>
      {stay.specialRequests && (
        <p className="mt-4 rounded-lg bg-warn-soft px-4 py-3">
          <strong>Requests:</strong> {stay.specialRequests}
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {stay.status === 'confirmed' && (
          <Button loading={busy === 'in'} onClick={() => run('in', { status: 'checked_in' }, `${stay.staff.name} checked in.`)}>
            <LogIn className="size-4" aria-hidden /> Check in
          </Button>
        )}
        {stay.status === 'checked_in' && (
          <Button variant="dark" loading={busy === 'out'} onClick={() => run('out', { status: 'checked_out' }, `${stay.staff.name} checked out.`)}>
            <LogOut className="size-4" aria-hidden /> Check out
          </Button>
        )}
        {(stay.status === 'confirmed' || stay.status === 'checked_in') && (
          <Button variant="danger" loading={busy === 'cancel'} onClick={() => run('cancel', { status: 'cancelled' }, `Stay ${stay.ref} cancelled.`)}>
            <XCircle className="size-4" aria-hidden /> Cancel stay
          </Button>
        )}
        {stay.status === 'cancelled' && (
          <Button variant="secondary" loading={busy === 'restore'} onClick={() => run('restore', { status: 'confirmed' }, `Stay ${stay.ref} restored.`)}>
            Restore booking
          </Button>
        )}
      </div>

      <div className="mt-6 border-t border-line pt-5 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="block font-semibold mb-1.5">Payment</span>
          <select className={selectClass} value={payment} onChange={(e) => setPayment(e.target.value as PaymentStatus)}>
            {Object.entries(PAYMENT).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="secondary"
          disabled={payment === stay.paymentStatus}
          loading={busy === 'pay'}
          onClick={() => run('pay', { paymentStatus: payment }, `Payment for ${stay.ref} set to ${PAYMENT[payment].toLowerCase()}.`)}
        >
          Save payment
        </Button>
      </div>
    </Modal>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}

// ---------- Rooms & beds ----------

function Rooms({ call }: { call: Call }) {
  const [data, setData] = useState<{ today: string; rooms: AdminRoom[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      call<{ today: string; rooms: AdminRoom[] }>('/api/admin/hostel/rooms').then(setData, (e: ApiError) => setError(e.message)),
    [call],
  );
  useEffect(() => {
    load();
  }, [load]);

  async function patch(url: string, body: Record<string, unknown>, msg: string) {
    setError(null);
    try {
      await call(url, { method: 'PATCH', body });
      setNotice(msg);
      await load();
    } catch (e) {
      setError((e as ApiError).message);
    }
  }

  if (!data) return error ? <Alert tone="error">{error}</Alert> : <Spinner />;

  const totalBeds = data.rooms.reduce((n, r) => n + r.beds.filter((b) => b.active).length, 0);
  const occupied = data.rooms.reduce((n, r) => n + r.occupiedTonight, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-muted">Beds taken tonight</p>
          <p className="text-3xl font-semibold tabular-nums">
            {occupied} / {totalBeds}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-muted">Free beds tonight</p>
          <p className="text-3xl font-semibold tabular-nums">{Math.max(0, totalBeds - occupied)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-muted">Rooms open</p>
          <p className="text-3xl font-semibold tabular-nums">
            {data.rooms.filter((r) => r.active).length} / {data.rooms.length}
          </p>
        </Card>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {data.rooms.map((room) => (
        <Card key={room.id} className={cx('p-5 sm:p-6', !room.active && 'opacity-70')}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <BedDouble className="size-5 text-muted" aria-hidden /> {room.name}
              </h2>
              <p className="text-muted">
                Floor {room.floor} · {room.occupiedTonight}/{room.beds.filter((b) => b.active).length} beds taken tonight ·{' '}
                {room.upcomingStays} current or upcoming stays
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PriceEdit
                label="From price"
                value={room.basePriceNight}
                onSave={(v) => patch(`/api/admin/hostel/rooms/${room.id}`, { basePriceNight: v }, `${room.name} from price updated.`)}
              />
              <Button
                size="sm"
                variant={room.active ? 'danger' : 'secondary'}
                onClick={() =>
                  patch(`/api/admin/hostel/rooms/${room.id}`, { active: !room.active }, room.active ? `${room.name} closed for new bookings.` : `${room.name} reopened.`)
                }
              >
                {room.active ? 'Close room' : 'Reopen room'}
              </Button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[0.95rem]">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Bed</th>
                  <th className="py-2 pr-4 font-semibold">Tonight</th>
                  <th className="py-2 pr-4 font-semibold">Price / night</th>
                  <th className="py-2 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {room.beds.map((bed) => (
                  <tr key={bed.id}>
                    <td className="py-2.5 pr-4 font-semibold whitespace-nowrap">{bed.bedNumber}</td>
                    <td className="py-2.5 pr-4">
                      {bed.occupiedBy ? <span className="font-medium">{bed.occupiedBy}</span> : <span className="text-muted">Free</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      <PriceEdit
                        value={bed.pricePerNight}
                        onSave={(v) => patch(`/api/admin/hostel/beds/${bed.id}`, { pricePerNight: v }, `Bed ${bed.bedNumber} price updated.`)}
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() =>
                          patch(
                            `/api/admin/hostel/beds/${bed.id}`,
                            { active: !bed.active },
                            bed.active ? `Bed ${bed.bedNumber} taken out of service.` : `Bed ${bed.bedNumber} back in service.`,
                          )
                        }
                        className={cx(
                          'rounded-full px-3 py-1 text-sm font-semibold border',
                          bed.active ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-line bg-soft text-muted',
                        )}
                        title="Click to switch"
                      >
                        {bed.active ? 'In service' : 'Out of service'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </div>
  );
}

function PriceEdit({ value, onSave, label }: { value: number; onSave: (v: number) => Promise<void>; label?: string }) {
  const [v, setV] = useState(String(value));
  const [busy, setBusy] = useState(false);
  const changed = Number(v) !== value;
  return (
    <span className="inline-flex items-center gap-2">
      {label && <span className="text-sm text-muted">{label}</span>}
      <span className="relative">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">£</span>
        <input
          aria-label={label ?? 'Price per night'}
          type="number"
          step="0.5"
          min="1"
          value={v}
          onChange={(e) => setV(e.target.value)}
          className="w-24 min-h-10 rounded-[10px] border-2 border-line bg-white pl-6 pr-2 tabular-nums focus:outline-none focus:border-brand-strong"
        />
      </span>
      {changed && (
        <Button
          size="sm"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await onSave(Number(v));
            setBusy(false);
          }}
        >
          Save
        </Button>
      )}
    </span>
  );
}
