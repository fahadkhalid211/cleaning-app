'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, Pencil } from 'lucide-react';
import { buttonClass, cx } from '@/components/styles';
import { Stepper } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { formatMoney, LIMITS } from '@/lib/config';
import { addDays, dayOfWeek, daysBetween, formatDateLong, formatTime } from '@/lib/dates';
import { useI18n } from '@/lib/i18n';
import { FREQUENCIES, quote, type Frequency, type Rooms } from '@/lib/pricing';
import { ADDON_UNITS, isCounted, type AccessMethod, type BookableWindow, type Catalog, type Slot } from '@/lib/types';

export type ChatCatalog = Catalog & { bookable: BookableWindow };

export interface Details {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postcode: string;
  access: AccessMethod;
  accessNotes: string;
  pets: boolean;
  notes: string;
  code: string;
}

export interface Draft {
  serviceId?: string;
  rooms?: Rooms;
  extras?: { id: string; quantity?: number }[];
  frequency?: Frequency;
  date?: string;
  startMin?: number;
  /** Kept while other answers are changed, so nothing typed is lost. */
  details?: Partial<Details>;
  /** The summary card has been shown. */
  sent?: boolean;
}

const COPY = {
  en: {
    q: { service: 'What kind of clean do you need?', rooms: 'How big is your home?', extras: 'Any extras?', frequency: 'How often?', date: 'Which day?', time: 'What time should we arrive?', details: 'Last step: your details' },
    rooms: ['Bedrooms', 'Bathrooms', 'Kitchens', 'Living rooms', 'Other rooms'],
    short: ['bed', 'bath', 'kitchen', 'living', 'other'],
    studio: 'Studio', bed: (n: number) => `${n} bed`, custom: 'Other size', incl: 'Includes a kitchen and living room',
    next: 'Continue', none: 'No extras', popular: 'Tap any you want', from: '/hour', estimate: 'Estimated total', more: 'More days', otherDate: 'Or pick a date',
    loading: 'Checking free times…', full: 'No times left that day. Please pick another.', changeDay: 'Pick another day',
    freq: { one_off: 'Just once', weekly: 'Every week', biweekly: 'Every 2 weeks', monthly: 'Every 4 weeks' },
    off: (n: number) => `save ${n}%`, edit: 'Change',
    name: 'Full name', email: 'Email', phone: 'Phone', street: 'House number and street', city: 'Town or city', postcode: 'Postcode',
    accessQ: 'How will the cleaner get in?', access: { home: "I'll be at home", key_safe: 'Key safe', concierge: 'Concierge / neighbour', other: 'Other' },
    accessNotes: 'Code or instructions for getting in', petsQ: 'Any pets?', yes: 'Yes', no: 'No', notes: 'Notes for your cleaner (optional)', code: 'Referral or discount code (optional)',
    review: 'Review my booking',
  },
  cn: {
    q: { service: '您需要哪种清洁服务？', rooms: '您的房屋有多大？', extras: '需要附加项目吗？', frequency: '服务频次？', date: '哪一天上门？', time: '几点到达？', details: '最后一步：填写您的信息' },
    rooms: ['卧室', '卫生间', '厨房', '客厅', '其他房间'],
    short: ['卧', '卫', '厨', '厅', '其他'],
    studio: '单间', bed: (n: number) => `${n}卧`, custom: '其他户型', incl: '含厨房和客厅',
    next: '继续', none: '不需要', popular: '点击选择所需项目', from: '/小时', estimate: '预估总价', more: '更多日期', otherDate: '或选择日期',
    loading: '正在查询空闲时间…', full: '当天已约满，请选择其他日期。', changeDay: '换一天',
    freq: { one_off: '仅一次', weekly: '每周', biweekly: '每两周', monthly: '每四周' },
    off: (n: number) => `优惠${n}%`, edit: '修改',
    name: '姓名', email: '邮箱', phone: '电话', street: '门牌号与街道', city: '城市或区域', postcode: '邮编',
    accessQ: '保洁员如何进门？', access: { home: '我在家', key_safe: '钥匙密码盒', concierge: '前台/邻居', other: '其他' },
    accessNotes: '密码或进门说明', petsQ: '家里有宠物吗？', yes: '有', no: '没有', notes: '给保洁员的备注（选填）', code: '推荐码或优惠码（选填）',
    review: '查看预约信息',
  },
};

const field = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-base focus:border-ink';
const choice = 'rounded-xl border-2 px-3.5 py-2.5 text-left font-medium transition-colors';
const picked = (on: boolean) => cx(choice, on ? 'border-brand-strong bg-brand-tint' : 'border-line bg-white hover:border-ink/40');

/** What the server expects: the same names the assistant's tools use. */
export function jobInput(d: Draft) {
  const r = d.rooms!;
  return {
    service_id: d.serviceId,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    kitchens: r.kitchens,
    living_rooms: r.livingRooms,
    extra_rooms: r.extraAreas,
    extras: d.extras,
    frequency: d.frequency,
  };
}

/** The booking questions as buttons and a form. No AI involved, so it is instant and can't misread an answer. */
export function GuidedBooking(props: {
  catalog: ChatCatalog;
  draft: Draft;
  setDraft: (d: Draft) => void;
  signedIn: boolean;
  onPrepare: (input: Record<string, unknown>) => Promise<void>;
}) {
  const { catalog, draft, setDraft } = props;
  const { t, locale } = useI18n();
  const cn = locale === 'cn';
  const c = COPY[cn ? 'cn' : 'en'];
  const serviceName = (id: string) => (t.servicesCatalog as Record<string, { title?: string }>)[id]?.title || catalog.services.find((s) => s.id === id)?.title || id;
  const extraName = (id: string) => (t.addonsCatalog as Record<string, { name?: string }>)[id]?.name || catalog.addons.find((a) => a.id === id)?.name || id;

  const service = catalog.services.find((s) => s.id === draft.serviceId);
  const step = !service
    ? 'service'
    : !draft.rooms
      ? 'rooms'
      : !draft.extras
        ? 'extras'
        : !draft.frequency
          ? 'frequency'
          : !draft.date
            ? 'date'
            : draft.startMin === undefined
              ? 'time'
              : 'details';

  const questionRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (step !== 'service') questionRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [step]);

  // Anything that changes the length of the job makes the chosen time uncertain.
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  const addons = (draft.extras ?? []).flatMap((e) => {
    const a = catalog.addons.find((x) => x.id === e.id);
    return a ? [{ ...a, qty: e.quantity }] : [];
  });
  const price = service && draft.rooms ? quote(service, draft.rooms, addons, draft.frequency ?? 'one_off') : null;

  const answered: { key: string; text: string; clear: Partial<Draft> }[] = [];
  if (service) answered.push({ key: 'service', text: serviceName(service.id), clear: { serviceId: undefined, startMin: undefined } });
  if (draft.rooms) {
    const r = draft.rooms;
    const counts = [r.bedrooms, r.bathrooms, r.kitchens, r.livingRooms, r.extraAreas];
    answered.push({ key: 'rooms', text: counts.map((n, i) => (n ? `${n} ${c.short[i]}` : '')).filter(Boolean).join(', '), clear: { rooms: undefined, startMin: undefined } });
  }
  if (draft.extras) {
    const names = draft.extras.map((e) => extraName(e.id) + (e.quantity ? ` ×${e.quantity}` : ''));
    answered.push({ key: 'extras', text: names.join(', ') || c.none, clear: { extras: undefined, startMin: undefined } });
  }
  if (draft.frequency) answered.push({ key: 'frequency', text: c.freq[draft.frequency], clear: { frequency: undefined } });
  if (draft.date) answered.push({ key: 'date', text: formatDateLong(draft.date, locale), clear: { date: undefined, startMin: undefined } });
  if (draft.startMin !== undefined) answered.push({ key: 'time', text: formatTime(draft.startMin), clear: { startMin: undefined } });

  return (
    <div className="space-y-3">
      {answered.length > 0 && (
        <ul className="flex flex-wrap justify-end gap-1.5">
          {answered.map((a) => (
            <li key={a.key}>
              <button type="button" onClick={() => set(a.clear)} title={c.edit} aria-label={`${c.edit}: ${a.text}`} className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3 py-1.5 text-sm text-white">
                {a.text}
                <Pencil className="size-3 opacity-70" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {price && (
        <p className="text-right text-sm text-muted">
          {c.estimate}: <strong className="text-ink">{formatMoney(price.total)}</strong>
        </p>
      )}

      <p ref={questionRef} className="w-fit max-w-[88%] scroll-mt-2 rounded-2xl rounded-bl-md border border-line bg-white px-3.5 py-2.5">
        {c.q[step]}
      </p>

      {step === 'service' && (
        <Choices>
          {catalog.services.map((s) => (
            <button key={s.id} type="button" onClick={() => set({ serviceId: s.id })} className={cx(picked(false), 'flex justify-between gap-3')}>
              <span>{serviceName(s.id)}</span>
              <span className="shrink-0 text-sm text-muted">
                {formatMoney(s.hourlyRate)}
                {c.from}
              </span>
            </button>
          ))}
        </Choices>
      )}

      {step === 'rooms' && <RoomsStep c={c} onDone={(rooms) => set({ rooms })} />}

      {step === 'extras' && <ExtrasStep catalog={catalog} name={extraName} c={c} cn={cn} onDone={(extras) => set({ extras })} />}

      {step === 'frequency' && (
        <Choices>
          {FREQUENCIES.map((f) => (
            <button key={f.id} type="button" onClick={() => set({ frequency: f.id })} className={cx(picked(false), 'flex justify-between gap-3')}>
              <span>{c.freq[f.id]}</span>
              {f.discountPercent > 0 && <span className="text-sm text-brand-strong">{c.off(f.discountPercent)}</span>}
            </button>
          ))}
        </Choices>
      )}

      {step === 'date' && <DateStep window={catalog.bookable} c={c} locale={locale} onPick={(date) => set({ date })} />}

      {step === 'time' && <TimeStep draft={draft} c={c} onPick={(startMin) => set({ startMin })} onOtherDay={() => set({ date: undefined })} />}

      {step === 'details' && <DetailsStep c={c} signedIn={props.signedIn} draft={draft} setDraft={setDraft} onPrepare={props.onPrepare} />}
    </div>
  );
}

type Copy = (typeof COPY)['en'];

const Choices = ({ children }: { children: ReactNode }) => <div className="grid gap-2">{children}</div>;

/** Common London homes as one tap; bedrooms and bathrooms. */
const HOMES = [[0, 1], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2]];

function RoomsStep({ c, onDone }: { c: Copy; onDone: (r: Rooms) => void }) {
  const [custom, setCustom] = useState(false);
  const [rooms, setRooms] = useState<Rooms>({ bedrooms: 2, bathrooms: 1, kitchens: 1, livingRooms: 1, extraAreas: 0 });
  const rows: [keyof Rooms, number, number][] = [
    ['bedrooms', 0, LIMITS.maxBedrooms],
    ['bathrooms', 1, LIMITS.maxBathrooms],
    ['kitchens', 0, LIMITS.maxKitchens],
    ['livingRooms', 0, LIMITS.maxLivingRooms],
    ['extraAreas', 0, LIMITS.maxExtraAreas],
  ];
  if (!custom) {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          {HOMES.map(([beds, baths]) => (
            <button key={`${beds}-${baths}`} type="button" onClick={() => onDone({ bedrooms: beds, bathrooms: baths, kitchens: 1, livingRooms: beds ? 1 : 0, extraAreas: 0 })} className={cx(picked(false), 'text-center')}>
              {beds ? c.bed(beds) : c.studio}, {baths} {c.short[1]}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setCustom(true)} className={buttonClass('secondary', 'sm', 'w-full')}>
          {c.custom}
        </button>
        <p className="text-center text-sm text-muted">{c.incl}</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-white px-3 py-1">
      {rows.map(([key, min, max], i) => (
        <Stepper key={key} label={c.rooms[i]} value={rooms[key]} min={min} max={max} onChange={(n) => setRooms({ ...rooms, [key]: n })} />
      ))}
      <button type="button" onClick={() => onDone(rooms)} className={buttonClass('primary', 'md', 'my-2 w-full')}>
        {c.next}
      </button>
    </div>
  );
}

function ExtrasStep({ catalog, name, c, cn, onDone }: { catalog: ChatCatalog; name: (id: string) => string; c: Copy; cn: boolean; onDone: (e: { id: string; quantity?: number }[]) => void }) {
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const ids = Object.keys(chosen);
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">{c.popular}</p>
      {catalog.addons.map((a) => {
        const on = a.id in chosen;
        const unit = isCounted(a.unit) ? ADDON_UNITS[a.unit] : null;
        return (
          <div key={a.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => {
                const next = { ...chosen };
                if (on) delete next[a.id];
                else next[a.id] = 1;
                setChosen(next);
              }}
              className={cx(picked(on), 'flex w-full items-center justify-between gap-3')}
            >
              <span className="flex items-center gap-2">
                {on && <Check className="size-4 text-brand-strong" aria-hidden />}
                {name(a.id)}
              </span>
              <span className="shrink-0 text-sm text-muted">
                +{formatMoney(a.price)}
                {unit ? (cn ? unit.cn.per : unit.en.per) : ''}
              </span>
            </button>
            {on && unit && (
              <div className="px-2">
                <Stepper label={cn ? unit.cn.count : unit.en.count} value={chosen[a.id]} min={1} max={unit.max} onChange={(n) => setChosen({ ...chosen, [a.id]: n })} />
              </div>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onDone(ids.map((id) => ({ id, ...(isCounted(catalog.addons.find((a) => a.id === id)!.unit) ? { quantity: chosen[id] } : {}) })))}
        className={buttonClass('primary', 'md', 'w-full')}
      >
        {ids.length ? c.next : c.none}
      </button>
    </div>
  );
}

function DateStep({ window: win, c, locale, onPick }: { window: BookableWindow; c: Copy; locale: string; onPick: (d: string) => void }) {
  const [shown, setShown] = useState(8);
  const [wrongDay, setWrongDay] = useState(false);
  const days = Array.from({ length: daysBetween(win.first, win.last) + 1 }, (_, i) => addDays(win.first, i)).filter((d) => win.weekdays.includes(dayOfWeek(d)));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {days.slice(0, shown).map((d) => (
          <button key={d} type="button" onClick={() => onPick(d)} className={cx(picked(false), 'text-center text-sm')}>
            {formatDateLong(d, locale)}
          </button>
        ))}
      </div>
      {shown < days.length && (
        <button type="button" onClick={() => setShown(shown + 8)} className={buttonClass('secondary', 'sm', 'w-full')}>
          {c.more}
        </button>
      )}
      <label className="block text-sm text-muted">
        {c.otherDate}
        <input
          type="date"
          min={win.first}
          max={win.last}
          className={cx(field, 'mt-1', wrongDay && 'border-danger')}
          onChange={(e) => {
            const d = e.target.value;
            if (days.includes(d)) onPick(d);
            else setWrongDay(Boolean(d));
          }}
        />
      </label>
    </div>
  );
}

function TimeStep({ draft, c, onPick, onOtherDay }: { draft: Draft; c: Copy; onPick: (m: number) => void; onOtherDay: () => void }) {
  const [times, setTimes] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ slots: Slot[] }>('/api/availability', {
      body: {
        date: draft.date,
        serviceId: draft.serviceId,
        rooms: draft.rooms,
        addonIds: draft.extras!.map((e) => e.id),
        addonQty: Object.fromEntries(draft.extras!.filter((e) => e.quantity).map((e) => [e.id, e.quantity])),
        frequency: draft.frequency,
      },
    }).then(
      (r) => setTimes(r.slots.filter((s) => s.available).map((s) => s.startMin)),
      (e: ApiError) => setError(e.message),
    );
  }, [draft]);

  if (error) return <Retry message={error} label={c.changeDay} onClick={onOtherDay} />;
  if (!times) return <p className="animate-pulse text-sm text-muted">{c.loading}</p>;
  if (!times.length) return <Retry message={c.full} label={c.changeDay} onClick={onOtherDay} />;
  return (
    <div className="grid grid-cols-3 gap-2">
      {times.map((m) => (
        <button key={m} type="button" onClick={() => onPick(m)} className={cx(picked(false), 'text-center')}>
          {formatTime(m)}
        </button>
      ))}
    </div>
  );
}

const Retry = ({ message, label, onClick }: { message: string; label: string; onClick: () => void }) => (
  <div className="space-y-2">
    <p className="text-sm text-muted">{message}</p>
    <button type="button" onClick={onClick} className={buttonClass('secondary', 'sm')}>
      {label}
    </button>
  </div>
);

function DetailsStep({ c, signedIn, draft, setDraft, onPrepare }: { c: Copy; signedIn: boolean; draft: Draft; setDraft: (d: Draft) => void; onPrepare: (input: Record<string, unknown>) => Promise<void> }) {
  const d: Details = { name: '', email: '', phone: '', street: '', city: '', postcode: '', access: 'home', accessNotes: '', pets: false, notes: '', code: '', ...draft.details };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Details>) => setDraft({ ...draft, details: { ...d, ...patch } });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onPrepare({
        ...jobInput(draft),
        date: draft.date,
        start_time: `${String(Math.floor(draft.startMin! / 60)).padStart(2, '0')}:${String(draft.startMin! % 60).padStart(2, '0')}`,
        street: d.street,
        city: d.city,
        postcode: d.postcode,
        access_method: d.access,
        access_notes: d.accessNotes,
        has_pets: d.pets,
        notes: d.notes,
        referral_code: d.code || undefined,
        contact_name: d.name,
        contact_email: d.email,
        contact_phone: d.phone,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const text = (key: 'name' | 'email' | 'phone' | 'street' | 'city' | 'postcode' | 'accessNotes' | 'notes' | 'code', autoComplete: string, type = 'text', required = true) => (
    <input type={type} required={required} autoComplete={autoComplete} placeholder={c[key]} aria-label={c[key]} value={d[key]} maxLength={key === 'notes' ? 500 : 200} onChange={(e) => set({ [key]: e.target.value })} className={field} />
  );

  return (
    <form onSubmit={submit} className="space-y-2 rounded-2xl border border-line bg-white p-3">
      {!signedIn && (
        <>
          {text('name', 'name')}
          {text('email', 'email', 'email')}
          {text('phone', 'tel', 'tel')}
        </>
      )}
      {text('street', 'street-address')}
      <div className="grid grid-cols-2 gap-2">
        {text('city', 'address-level2')}
        {text('postcode', 'postal-code')}
      </div>
      <p className="pt-1 text-sm font-semibold">{c.accessQ}</p>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(c.access) as AccessMethod[]).map((m) => (
          <button key={m} type="button" aria-pressed={d.access === m} onClick={() => set({ access: m })} className={cx(picked(d.access === m), 'text-sm')}>
            {c.access[m]}
          </button>
        ))}
      </div>
      {d.access !== 'home' && text('accessNotes', 'off')}
      <div className="flex items-center justify-between pt-1">
        <p className="text-sm font-semibold">{c.petsQ}</p>
        <div className="flex gap-2">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" aria-pressed={d.pets === v} onClick={() => set({ pets: v })} className={cx(picked(d.pets === v), 'text-sm')}>
              {v ? c.yes : c.no}
            </button>
          ))}
        </div>
      </div>
      {text('notes', 'off', 'text', false)}
      {text('code', 'off', 'text', false)}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={buttonClass('primary', 'md', 'w-full')}>
        {busy ? '…' : c.review}
      </button>
    </form>
  );
}
