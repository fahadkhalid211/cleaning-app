// Shapes the API returns to the browser.

import type { Frequency, Rooms } from './pricing';

export type BookingStatus = 'confirmed' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type AccessMethod = 'home' | 'key_safe' | 'concierge' | 'other';
export type PaymentStatus = 'unpaid' | 'deposit_paid' | 'paid';

export const STATUS_LABEL: Record<BookingStatus, string> = {
  confirmed: 'Confirmed',
  on_the_way: 'Cleaner on the way',
  in_progress: 'Cleaning in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: 'Payment Pending',
  deposit_paid: 'Deposit Paid',
  paid: 'Fully Paid',
};

export const ACCESS_LABEL: Record<AccessMethod, string> = {
  home: "I'll be at home",
  key_safe: 'Key safe / lockbox',
  concierge: 'Concierge or neighbour',
  other: 'Other (explain below)',
};

export interface Service {
  id: string;
  title: string;
  short: string;
  description: string;
  hourlyRate: number;
  minHours: number;
  timeMultiplier: number;
  icon: string;
  includes: string[];
  active: boolean;
}

export interface Addon {
  id: string;
  name: string;
  description: string;
  /** For counted extras (per hour, per window) this is the price and minutes for one unit. */
  price: number;
  durationMin: number;
  unit: AddonUnit;
  active: boolean;
}

/** 'item' = flat price; 'hour' / 'window' = the customer chooses how many. */
export type AddonUnit = 'item' | 'hour' | 'window';

export const ADDON_UNITS: Record<
  Exclude<AddonUnit, 'item'>,
  { max: number; en: { per: string; count: string; one: string; many: string }; cn: { per: string; count: string; suffix: string } }
> = {
  hour: { max: 4, en: { per: '/hr', count: 'Hours', one: 'hour', many: 'hours' }, cn: { per: '/小时', count: '小时数', suffix: '小时' } },
  window: { max: 40, en: { per: '/window', count: 'Windows', one: 'window', many: 'windows' }, cn: { per: '/扇', count: '窗户数量', suffix: '扇窗' } },
};

export const isCounted = (u: AddonUnit): u is Exclude<AddonUnit, 'item'> => u !== 'item';

/** "Ironing (2 hours)", "Inside windows (12 windows)" */
export function addonLabel(name: string, unit: AddonUnit, qty: number | undefined, locale: string = 'en') {
  if (!isCounted(unit) || !qty) return name;
  const u = ADDON_UNITS[unit];
  return locale === 'cn' ? `${name}（${qty}${u.cn.suffix}）` : `${name} (${qty} ${qty === 1 ? u.en.one : u.en.many})`;
}

export interface Catalog {
  services: Service[];
  addons: Addon[];
  depositPercent?: number;
  paymentsEnabled?: boolean;
}

export interface Slot {
  startMin: number;
  available: boolean;
}

export interface BookingView {
  ref: string;
  status: BookingStatus;
  serviceId: string;
  serviceTitle: string;
  frequency: Frequency;
  rooms: Rooms;
  addons: { id: string; name: string; price: number; qty?: number }[];
  date: string;
  startMin: number;
  durationMin: number;
  street: string;
  city: string;
  postcode: string;
  accessMethod: AccessMethod;
  accessNotes: string;
  hasPets: boolean;
  notes: string;
  subtotal: number;
  discount: number;
  total: number;
  /** Taken off the first clean of a referred customer. */
  referralDiscount?: number;
  /** Account credit spent on this booking. */
  creditUsed?: number;
  depositAmount?: number;
  paymentStatus?: PaymentStatus;
  paypalOrderId?: string | null;
  createdAt: string;
  canChange: boolean;
  /** Admin only: money was received through PayPal (not just marked as paid by hand). */
  paidOnline?: boolean;
  cleaner: { id: number; name: string; phone?: string } | null;
  /** The customer's review of this clean. Sent to the customer and admin. */
  review?: { rating: number; comment: string } | null;
  customer?: { id: number; name: string; phone: string; email?: string };
}

export interface MeResponse {
  user: { id: number; role: 'customer' | 'cleaner' | 'admin'; name: string; email: string; phone: string } | null;
}

// ---------------------------------------------------------------------------
// Hostel Booking System Types
// ---------------------------------------------------------------------------

export type HostelRoomType = 'mixed' | 'female' | 'male' | 'deluxe';
export type BunkTier = 'top' | 'bottom';
export type HostelBookingStatus = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';

export interface HostelRoom {
  id: string;
  name: string;
  slug: string;
  type: HostelRoomType;
  floor: number;
  capacity: number;
  basePriceNight: number;
  features: string[];
  description: string;
}

export interface HostelBed {
  id: string;
  roomId: string;
  bedNumber: string;
  tier: BunkTier;
  bunkGroup: string;
  positionCol: number;
  positionRow: number;
  hasWindowView: boolean;
  hasExtraStorage: boolean;
  pricePerNight: number;
  features: string[];
  isAvailable?: boolean;
}

export interface HostelAddon {
  id: string;
  name: string;
  description: string;
  price: number;
  perNight?: boolean;
}

export interface HostelBookingView {
  ref: string;
  roomId: string;
  roomName: string;
  roomType: HostelRoomType;
  bedId: string;
  bedLabel: string;
  tier: BunkTier;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestGender?: string;
  eta?: string;
  specialRequests?: string;
  subtotal: number;
  addons: { id: string; name: string; price: number }[];
  total: number;
  depositAmount: number;
  paymentStatus: PaymentStatus;
  status: HostelBookingStatus;
  paypalOrderId?: string | null;
  createdAt: string;
}


/** Dates customers can book: first to last, on these weekdays (0 = Sunday). */
export interface BookableWindow {
  first: string;
  last: string;
  weekdays: number[];
}

export interface CleanerReviews {
  count: number;
  average: number | null;
  reviews: { ref: string; date: string; serviceTitle: string; rating: number; comment: string; customer: string }[];
}

/** A cleaner's weekly hours and upcoming days off (minutes after midnight, weekday 0 = Sunday). */
export interface CleanerAvailability {
  /** False until hours are saved: the cleaner works full business hours. */
  custom: boolean;
  days: { weekday: number; working: boolean; start: number; end: number }[];
  timeOff: { id: number; startDate: string; endDate: string; note: string }[];
  business: { dayStartMin: number; dayEndMin: number; workingDays: number[]; stepMin: number };
}

export interface AvailabilitySaveResult {
  availability: CleanerAvailability;
  /** Upcoming jobs given to another cleaner because they no longer fit. */
  moved: { ref: string; date: string; startMin: number; to: string }[];
  /** Jobs that don't fit but no one else is free for: the admin needs to sort these out. */
  unassigned: { ref: string; date: string; startMin: number }[];
}
