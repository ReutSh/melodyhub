import type { Compensation, Currency, Opportunity, OpportunityType, PaymentBasis } from '../types';

/** Every opportunity type, in the order the create form shows them. */
export const OPPORTUNITY_TYPES: readonly OpportunityType[] = ['gig', 'collaboration', 'jam', 'replacement'];

export interface OpportunityTypeConfig {
  /** Short label on the card's type badge. */
  badge: string;
  /** One line under the type's radio card in the create form. */
  description: string;
  /** The response button, and its text once the user has responded. */
  cta: string;
  activeCta: string;
  /** Minimum instruments or roles the author lists (replacements use the replaced role instead). */
  minRoles: number;
  /** Minimum genres; 0 means the type has no genres field. */
  minGenres: number;
  /** Whether the event date and start time are required. */
  dateRequired: boolean;
}

/** One place for per-type wording and rules, so every screen and card says the same thing (§8.1). */
export const OPPORTUNITY_TYPE_CONFIG: Readonly<Record<OpportunityType, OpportunityTypeConfig>> = {
  gig: {
    badge: 'Gig',
    description: 'Hire musicians for a show or event',
    cta: 'I’m interested',
    activeCta: 'Interested',
    minRoles: 1,
    minGenres: 0,
    dateRequired: true,
  },
  collaboration: {
    badge: 'Collaboration',
    description: 'Find people to make music with',
    cta: 'Apply',
    activeCta: 'Applied',
    minRoles: 1,
    minGenres: 1,
    dateRequired: false,
  },
  jam: {
    badge: 'Jam session',
    description: 'Invite players to jam',
    cta: 'Join the jam',
    activeCta: 'You’re in',
    minRoles: 0,
    minGenres: 1,
    dateRequired: true,
  },
  replacement: {
    badge: 'Replacement',
    description: 'Find a sub for a booked gig',
    cta: 'Apply to sub',
    activeCta: 'Applied',
    minRoles: 0,
    minGenres: 0,
    dateRequired: true,
  },
};

export const CURRENCIES: readonly Currency[] = ['USD', 'EUR', 'GBP', 'ILS', 'CAD', 'AUD'];

export const PAYMENT_BASIS_LABELS: Readonly<Record<PaymentBasis, string>> = {
  'per-musician': 'per musician',
  'per-performance': 'per performance',
  hourly: 'per hour',
  daily: 'per day',
  'flat-fee': 'flat fee',
};

export const PAYMENT_BASES = Object.keys(PAYMENT_BASIS_LABELS) as PaymentBasis[];

/** "$250", "€10.50", "₪1,200", "CA$40": whole amounts without decimals; other dollars stay distinct from USD. */
export function formatMoney(amount: number, currency: Currency): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'symbol',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount);
}

/** "Paid · $250 per musician" or "Unpaid". */
export function formatCompensation(compensation: Compensation): string {
  if (!compensation.paid) return 'Unpaid';
  return `Paid · ${formatMoney(compensation.amount, compensation.currency)} ${PAYMENT_BASIS_LABELS[compensation.basis]}`;
}

/** "Free to join" or "Fee · €10". */
export function formatParticipationFee(fee: { amount: number; currency: Currency } | undefined): string {
  return fee ? `Fee · ${formatMoney(fee.amount, fee.currency)}` : 'Free to join';
}

/** Today's local calendar date as 'YYYY-MM-DD'. */
export function todayLocal(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A 'YYYY-MM-DD' string as a local Date at midnight, or undefined if it isn't a real calendar date. */
export function parseLocalDate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  // Rejects dates like 2027-02-30, which Date silently rolls over.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

/** Minutes after midnight for 'HH:mm' (24-hour), or undefined if invalid. */
export function parseTime(value: string): number | undefined {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}

function formatClock(minutes: number, withPeriod: boolean): string {
  const hours24 = Math.floor(minutes / 60);
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const time = `${String(hours12)}:${String(minutes % 60).padStart(2, '0')}`;
  return withPeriod ? `${time} ${hours24 < 12 ? 'AM' : 'PM'}` : time;
}

/** "8:00–11:00 PM", "11:00 AM–2:00 PM" or "8:00 PM". */
export function formatTimeRange(startTime: string, endTime?: string): string {
  const start = parseTime(startTime);
  if (start === undefined) return '';
  const end = endTime === undefined ? undefined : parseTime(endTime);
  if (end === undefined) return formatClock(start, true);
  const samePeriod = start < 720 === end < 720;
  return `${formatClock(start, !samePeriod)}–${formatClock(end, true)}`;
}

/**
 * "Sat, Jan 9 · 8:00–11:00 PM", with the year when it isn't this year
 * ("Sat, Jan 9, 2027 · 8:00 PM"), or "Flexible dates" when there's no date.
 */
export function formatEventWhen(
  opportunity: Pick<Opportunity, 'eventDate' | 'startTime' | 'endTime'>,
  today = todayLocal(),
): string {
  const date = opportunity.eventDate ? parseLocalDate(opportunity.eventDate) : undefined;
  if (!date) return 'Flexible dates';
  const sameYear = opportunity.eventDate?.slice(0, 4) === today.slice(0, 4);
  const day = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const time = opportunity.startTime ? formatTimeRange(opportunity.startTime, opportunity.endTime) : '';
  return time ? `${day} · ${time}` : day;
}

/** True when the event date is before today (local). Opportunities without a date never pass. */
export function isPastOpportunity(opportunity: Pick<Opportunity, 'eventDate'>, today = todayLocal()): boolean {
  const { eventDate } = opportunity;
  return eventDate !== undefined && eventDate !== '' && eventDate < today;
}
