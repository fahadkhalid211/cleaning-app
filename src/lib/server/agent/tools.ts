import 'server-only';
import { randomUUID } from 'node:crypto';
import type { ChatItem } from '@/lib/chat-types';
import { formatMoney, LIMITS, SCHEDULE } from '@/lib/config';
import { addDays, dayOfWeek, daysBetween, formatDateLong, formatTimeRange } from '@/lib/dates';
import { FREQUENCIES } from '@/lib/pricing';
import { ACCESS_LABEL, ADDON_UNITS, isCounted, type Catalog } from '@/lib/types';
import type { SessionUser } from '../auth';
import { customerHasClash, getForCustomer, listForCustomer, parseDraft, parseJob } from '../bookings';
import { getCatalog } from '../catalog';
import { getDb } from '../db';
import { HttpError } from '../http';
import { calculateDeposit, createCheckoutSession, getDepositPercentage, isPayPalConfigured } from '../paypal';
import { assertBookableDate, availability, bookableWindow, openWeekdays } from '../scheduling';
import type { ChatData } from './store';

export interface ToolContext {
  user: SessionUser | null;
  data: ChatData;
  origin: string;
  locale: 'en' | 'cn';
  /** Shows a card in the chat. */
  show: (item: ChatItem) => void;
}

// Kept terse: the tool definitions are re-sent with every request and count against Groq's token limit.
const str = (description?: string) => ({ type: 'string' as const, description });
const int = { type: 'integer' as const };

const JOB_PROPERTIES = {
  service_id: str(),
  bedrooms: int,
  bathrooms: int,
  kitchens: int,
  living_rooms: int,
  extra_rooms: int,
  extras: {
    type: 'array' as const,
    items: { type: 'object' as const, properties: { id: str(), quantity: int }, required: ['id'] },
  },
  frequency: { type: 'string' as const, enum: FREQUENCIES.map((f) => f.id) },
};
const JOB_REQUIRED = ['service_id', 'bedrooms', 'bathrooms', 'kitchens', 'living_rooms', 'extra_rooms', 'extras', 'frequency'];

const tool = (name: string, description: string, properties: object = {}, required: string[] = []) => ({
  type: 'function' as const,
  function: { name, description, parameters: { type: 'object', properties, required } },
});

export const TOOLS = [
  tool(
    'check_price_and_times',
    'Exact price and duration, free arrival times on a date, and next free dates. Use for any price or availability.',
    { ...JOB_PROPERTIES, date: str('YYYY-MM-DD; omit if not chosen') },
    JOB_REQUIRED,
  ),
  tool(
    'prepare_booking',
    'Show the summary card with the Confirm button. Books nothing. Call once all details are known.',
    {
      ...JOB_PROPERTIES,
      date: str('YYYY-MM-DD'),
      start_time: str('HH:MM, a free time'),
      street: str(),
      city: str(),
      postcode: str(),
      access_method: { type: 'string', enum: Object.keys(ACCESS_LABEL) },
      access_notes: str('required unless access_method is home'),
      has_pets: { type: 'boolean' },
      notes: str(),
      referral_code: str(),
      contact_name: str(),
      contact_email: str(),
      contact_phone: str(),
    },
    [...JOB_REQUIRED, 'date', 'start_time', 'street', 'city', 'postcode', 'access_method', 'has_pets'],
  ),
  tool('get_my_bookings', "The signed-in customer's bookings and payment status."),
  tool('send_payment_link', "Show a payment button for the signed-in customer's unpaid booking.", { ref: str('e.g. HD-ABC123') }, ['ref']),
];

type Input = Record<string, unknown>;

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayName = (date: string) => WEEKDAYS[dayOfWeek(date)];

/** Tool input -> the same body the website's booking form sends, so both are validated and priced by one code path. */
function jobBody(input: Input) {
  const extras = (Array.isArray(input.extras) ? input.extras : []) as { id?: unknown; quantity?: unknown }[];
  return {
    serviceId: input.service_id,
    rooms: {
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      kitchens: input.kitchens,
      livingRooms: input.living_rooms,
      extraAreas: input.extra_rooms,
    },
    addonIds: extras.map((e) => e.id),
    addonQty: Object.fromEntries(extras.filter((e) => e.quantity !== undefined).map((e) => [String(e.id), e.quantity])),
    frequency: input.frequency,
  };
}

/** Today's catalogue and rules, read from the database for every message so admin changes apply at once. */
export function catalogText(): string {
  const catalog: Catalog = getCatalog();
  const { first, last } = bookableWindow();
  const services = catalog.services.map((s) => `- ${s.id}: ${s.title}, £${s.hourlyRate}/hour, min ${s.minHours}h. ${s.short}`);
  const extras = catalog.addons.map(
    (a) => `- ${a.id}: ${a.name}, £${a.price}${isCounted(a.unit) ? ` per ${a.unit} (ask how many, max ${ADDON_UNITS[a.unit].max})` : ''}`,
  );
  return [
    'SERVICES', ...services,
    'EXTRAS', ...extras,
    `FREQUENCY: ${FREQUENCIES.map((f) => `${f.id} (${f.label}, ${f.discountPercent}% off)`).join(', ')}`,
    `ROOM LIMITS: ${Object.entries(LIMITS).map(([k, n]) => `${k.slice(3)} ${n}`).join(', ')}; bathrooms at least 1`,
    `ACCESS: ${Object.entries(ACCESS_LABEL).map(([k, label]) => `${k} = ${label}`).join(', ')}`,
    `DATES: ${first} to ${last}, open ${openWeekdays(getDb()).map((d) => WEEKDAYS[d].slice(0, 3)).join(' ')}. Arrival on the hour from ${hhmm(SCHEDULE.dayStartMin)}, finished by ${hhmm(SCHEDULE.dayEndMin)}.`,
    `PAYMENT: ${isPayPalConfigured() ? `${getDepositPercentage()}% deposit by PayPal after confirming` : 'after the clean'}. Free cancel or move until ${SCHEDULE.changeCutoffHours}h before.`,
  ].join('\n');
}

/** Free arrival times on a date, leaving out ones that overlap this customer's own bookings. */
export function freeTimes(date: string, durationMin: number, user: SessionUser | null): number[] {
  const db = getDb();
  return availability(db, date, durationMin)
    .filter((s) => s.available && !(user && customerHasClash(db, user.id, date, s.startMin, durationMin)))
    .map((s) => s.startMin);
}

export function nextFreeDates(after: string | null, durationMin: number, user: SessionUser | null, count = 3) {
  const { first, last } = bookableWindow();
  const out: { date: string; weekday: string; times: string[] }[] = [];
  let date = after && daysBetween(first, after) >= 0 ? addDays(after, 1) : first;
  for (; out.length < count && daysBetween(date, last) >= 0; date = addDays(date, 1)) {
    const times = freeTimes(date, durationMin, user);
    if (times.length) out.push({ date, weekday: weekdayName(date), times: times.map(hhmm) });
  }
  return out;
}

function checkPriceAndTimes(input: Input, ctx: ToolContext) {
  const job = parseJob(jobBody(input), getCatalog());
  const q = job.quote;
  const price = {
    duration_hours: q.hours,
    subtotal_gbp: q.subtotal,
    frequency_discount_gbp: q.discount,
    total_gbp: q.total,
  };
  if (input.date === undefined || input.date === '') {
    return { price, next_free: nextFreeDates(null, q.durationMin, ctx.user) };
  }
  assertBookableDate(input.date);
  const times = freeTimes(input.date, q.durationMin, ctx.user);
  return {
    price,
    date: input.date,
    weekday: weekdayName(input.date),
    free_times: times.map(hhmm),
    ...(times.length < 3 ? { other_dates: nextFreeDates(input.date, q.durationMin, ctx.user) } : {}),
  };
}

function prepareBooking(input: Input, ctx: ToolContext) {
  const time = /^(\d{1,2}):(\d{2})$/.exec(String(input.start_time ?? ''));
  if (!time) throw new HttpError(400, 'start_time must be HH:MM.');
  const startMin = Number(time[1]) * 60 + Number(time[2]);
  const body: Input = {
    ...jobBody(input),
    date: input.date,
    startMin,
    street: input.street,
    city: input.city,
    postcode: input.postcode,
    accessMethod: input.access_method,
    accessNotes: input.access_notes ?? '',
    hasPets: input.has_pets,
    notes: input.notes ?? '',
    referralCode: typeof input.referral_code === 'string' ? input.referral_code.toUpperCase() : undefined,
  };
  const d = parseDraft(body, getCatalog());
  if (d.accessMethod !== 'home' && d.accessNotes.trim().length < 3) {
    throw new HttpError(400, 'Ask how the cleaner can get in (access_notes).');
  }
  if (!freeTimes(d.date, d.durationMin, ctx.user).includes(d.startMin)) {
    return {
      shown: false,
      reason: 'That time is no longer free. Offer one of these instead.',
      free_times_that_day: freeTimes(d.date, d.durationMin, ctx.user).map(hhmm),
      other_dates: nextFreeDates(d.date, d.durationMin, ctx.user),
    };
  }

  const cn = ctx.locale === 'cn';
  const deposit = isPayPalConfigured() ? calculateDeposit(d.total).depositAmount : 0;
  const rooms = d.rooms;
  const lines = [
    { label: cn ? '服务' : 'Service', value: d.serviceTitle },
    { label: cn ? '日期' : 'Date', value: formatDateLong(d.date, ctx.locale) },
    { label: cn ? '时间' : 'Time', value: formatTimeRange(d.startMin, d.durationMin) },
    { label: cn ? '频率' : 'How often', value: FREQUENCIES.find((f) => f.id === d.frequency)!.label },
    {
      label: cn ? '房间' : 'Home',
      value: cn
        ? `${rooms.bedrooms}卧 ${rooms.bathrooms}卫 ${rooms.kitchens}厨 ${rooms.livingRooms}厅 其他${rooms.extraAreas}`
        : `${rooms.bedrooms} bed, ${rooms.bathrooms} bath, ${rooms.kitchens} kitchen, ${rooms.livingRooms} living, ${rooms.extraAreas} other`,
    },
    { label: cn ? '附加项目' : 'Extras', value: d.addons.map((a) => a.name).join(', ') || (cn ? '无' : 'None') },
    { label: cn ? '地址' : 'Address', value: `${d.street}, ${d.city}, ${d.postcode}` },
    { label: cn ? '入户方式' : 'Access', value: ACCESS_LABEL[d.accessMethod] + (d.accessNotes ? `: ${d.accessNotes}` : '') },
    ...(d.hasPets ? [{ label: cn ? '宠物' : 'Pets', value: cn ? '有' : 'Yes' }] : []),
    ...(d.notes ? [{ label: cn ? '备注' : 'Notes', value: d.notes }] : []),
    ...(body.referralCode ? [{ label: cn ? '优惠码' : 'Code', value: String(body.referralCode) }] : []),
  ];
  const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 254) : '');
  const proposal = {
    id: randomUUID(),
    lines,
    total: d.total,
    deposit,
    paymentsEnabled: isPayPalConfigured(),
    contact: { name: text(input.contact_name), email: text(input.contact_email), phone: text(input.contact_phone) },
  };
  ctx.data.proposal = { ...proposal, input: body };
  ctx.show({ type: 'proposal', proposal });
  return {
    shown: true,
    total_gbp: d.total,
    total_text: formatMoney(d.total),
    signed_in: ctx.user?.role === 'customer',
    note: 'Not booked yet. Ask the customer to check the card and press Confirm.',
  };
}

function requireCustomer(ctx: ToolContext): SessionUser {
  if (ctx.user?.role !== 'customer') {
    throw new HttpError(401, 'The customer is not signed in. Ask them to log in with the Log in button at the top of the page.');
  }
  return ctx.user;
}

async function sendPaymentLink(input: Input, ctx: ToolContext) {
  const user = requireCustomer(ctx);
  const b = getForCustomer(getDb(), user.id, input.ref);
  if (b.status === 'cancelled') return { sent: false, reason: 'That booking is cancelled.' };
  if (b.paymentStatus !== 'unpaid') return { sent: false, reason: `Already ${b.paymentStatus === 'paid' ? 'paid' : 'has its deposit paid'}.` };
  if (!isPayPalConfigured()) return { sent: false, reason: 'Online payment is not available; payment is taken after the clean.' };
  const { depositAmount } = calculateDeposit(b.total);
  const url = await createCheckoutSession({
    bookingRef: b.ref, serviceTitle: b.serviceTitle, totalAmount: b.total, depositAmount, date: b.date, origin: ctx.origin, locale: ctx.locale,
  });
  if (!url) return { sent: false, reason: 'Could not create a payment link.' };
  ctx.show({ type: 'pay', ref: b.ref, amount: depositAmount, checkoutUrl: url });
  return { sent: true, note: 'A payment button is now showing in the chat.' };
}

export async function runTool(name: string, input: Input, ctx: ToolContext): Promise<unknown> {
  switch (name) {
    case 'check_price_and_times':
      return checkPriceAndTimes(input, ctx);
    case 'prepare_booking':
      return prepareBooking(input, ctx);
    case 'get_my_bookings':
      return listForCustomer(getDb(), requireCustomer(ctx).id)
        .slice(0, 10)
        .map((b) => ({
          ref: b.ref, status: b.status, service: b.serviceTitle, date: b.date, weekday: weekdayName(b.date), arrival: hhmm(b.startMin),
          total_gbp: b.total, payment: b.paymentStatus,
        }));
    case 'send_payment_link':
      return sendPaymentLink(input, ctx);
    default:
      throw new HttpError(400, 'Unknown tool.');
  }
}
