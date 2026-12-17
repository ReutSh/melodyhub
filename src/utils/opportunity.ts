import type { Compensation, Currency, Opportunity, OpportunityType, PaymentBasis } from '../types';
import { formatWhen, todayIn, utcToZonedParts, viewerTimeZone } from './time';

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

export interface WhenOptions {
  now?: Date;
  /** The viewer's zone; defaults to the browser's. */
  viewerZone?: string;
}

/** Remote opportunities ("Remote", "Remote (Zoom)") have no venue clock worth showing. */
const isRemote = (location: string): boolean => /^remote\b/i.test(location.trim());

/**
 * "Sat, Jan 9 · 8:00–11:00 PM" in the viewer's time zone, with the year when it isn't this year,
 * plus the venue's local time when it's elsewhere (formatWhen), or "Flexible dates" when there's no date.
 */
export function formatEventWhen(
  opportunity: Pick<Opportunity, 'startsAt' | 'endsAt' | 'timeZone' | 'location'>,
  { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {},
): string {
  if (!opportunity.startsAt) return 'Flexible dates';
  return formatWhen(opportunity.startsAt, opportunity.endsAt, {
    viewerZone,
    eventZone: opportunity.timeZone,
    showEventZone: !isRemote(opportunity.location),
    now,
  });
}

/** True when the event's date is before today, both in the viewer's zone. Opportunities without a date never pass. */
export function isPastOpportunity(
  opportunity: Pick<Opportunity, 'startsAt'>,
  { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {},
): boolean {
  const { startsAt } = opportunity;
  return startsAt !== undefined && utcToZonedParts(startsAt, viewerZone).date < todayIn(viewerZone, now);
}
