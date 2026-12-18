// Shared, non-secret business settings. Safe to import from client and server.

export const BRAND = {
  name: 'Hoodie',
  phone: '020 8058 0418',
  phoneHref: 'tel:+442080580418',
  email: 'hello@hoodie.services',
  domain: 'hoodie.services',
  url: 'https://hoodie.services',
};

/** Referral scheme: the friend gets money off their first clean; the referrer gets credit (customer) or pay (cleaner) once it is done. */
export const REFERRAL = {
  friendDiscount: 10,
  referrerReward: 10,
  /** Most rewards one referrer can earn in a calendar month. */
  monthlyRewardCap: 10,
};

export const CURRENCY = { code: 'GBP', symbol: '£', locale: 'en-GB' };

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat(CURRENCY.locale, { style: 'currency', currency: CURRENCY.code }).format(amount);
}

/** "£10" for whole pounds, "£9.50" otherwise. For headlines and offers, not for prices with pence. */
export function formatMoneyShort(amount: number): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat(CURRENCY.locale, {
    style: 'currency',
    currency: CURRENCY.code,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

/** Business timezone used to decide what "today" is and when slots start. */
export const BUSINESS_TZ = 'Europe/London';

export const SCHEDULE = {
  /** Earliest start, minutes after midnight (08:00). */
  dayStartMin: 8 * 60,
  /** Every job must be finished by this time (18:00). */
  dayEndMin: 18 * 60,
  /** Customers pick start times on this grid. */
  slotStepMin: 60,
  /** Travel/rest gap a cleaner needs between two jobs. */
  bufferMin: 30,
  /** How far ahead customers can book. */
  horizonDays: 60,
  /** Days every cleaner works unless they change their hours (0 = Sunday). */
  workingDays: [1, 2, 3, 4, 5, 6],
  /** Days a cleaner can opt in to. Customers can only book them when a cleaner works them. */
  optionalDays: [0],
  /** Customers can cancel or move a booking until this many hours before it starts. */
  changeCutoffHours: 24,
};

export const LIMITS = {
  maxBedrooms: 8,
  maxBathrooms: 6,
  maxKitchens: 3,
  maxLivingRooms: 4,
  maxExtraAreas: 5,
};
