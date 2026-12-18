import type {
  Compensation,
  Currency,
  EventKind,
  Opportunity,
  OpportunityStatus,
  OpportunityType,
  ParticipationKind,
  ParticipationStatus,
  PaymentBasis,
  Spots,
  TypeFilter,
} from '../types';
import { pluralize } from './format';
import { formatDate, formatWhen, todayIn, utcToZonedParts, viewerTimeZone } from './time';

/** Every opportunity type, in the order the create form shows them. */
export const OPPORTUNITY_TYPES: readonly OpportunityType[] = ['gig', 'collaboration', 'jam', 'replacement', 'event'];

export interface OpportunityTypeConfig {
  /** Short label on the card's type badge. */
  badge: string;
  /** One line under the type's radio card in the create form. */
  description: string;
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
    minRoles: 1,
    minGenres: 0,
    dateRequired: true,
  },
  collaboration: {
    badge: 'Collaboration',
    description: 'Find people to make music with',
    minRoles: 1,
    minGenres: 1,
    dateRequired: false,
  },
  jam: {
    badge: 'Jam session',
    description: 'Invite players to jam',
    minRoles: 0,
    minGenres: 1,
    dateRequired: true,
  },
  replacement: {
    badge: 'Replacement',
    description: 'Find a sub for a booked gig',
    minRoles: 0,
    minGenres: 0,
    dateRequired: true,
  },
  event: {
    badge: 'Event',
    description: 'A show, workshop or open mic to attend',
    minRoles: 0,
    minGenres: 1,
    dateRequired: true,
  },
};

export const EVENT_KINDS: readonly EventKind[] = ['show', 'workshop', 'open_mic'];
export const EVENT_KIND_LABELS: Readonly<Record<EventKind, string>> = { show: 'Show', workshop: 'Workshop', open_mic: 'Open mic' };

/** The hub's type filter, in order; event kinds follow "Event". */
export const TYPE_FILTERS: readonly TypeFilter[] = ['gig', 'collaboration', 'jam', 'replacement', 'event', 'show', 'workshop', 'open_mic'];
export const TYPE_FILTER_LABELS: Readonly<Record<TypeFilter, string>> = {
  gig: 'Gigs',
  collaboration: 'Collaborations',
  jam: 'Jam sessions',
  replacement: 'Replacements',
  event: 'Events (all)',
  show: 'Shows',
  workshop: 'Workshops',
  open_mic: 'Open mics',
};

/** The badge: "Gig", or the event's kind ("Open mic"). */
export function typeLabel(opportunity: Pick<Opportunity, 'type'> & { eventKind?: EventKind }): string {
  return opportunity.type === 'event' && opportunity.eventKind ? EVENT_KIND_LABELS[opportunity.eventKind] : OPPORTUNITY_TYPE_CONFIG[opportunity.type].badge;
}

/** What responding creates (product §13.2): musicians apply, jams and workshops register, shows RSVP. */
export function participationKindFor(opportunity: Opportunity): ParticipationKind {
  if (opportunity.type === 'jam') return 'registration';
  if (opportunity.type === 'event') return opportunity.eventKind === 'show' ? 'rsvp' : 'registration';
  return 'application';
}

/** Spots: musicians needed, or an event's capacity (null = no limit). */
export function spotsTotal(opportunity: Opportunity): number | null {
  return opportunity.type === 'event' ? opportunity.capacity : opportunity.musiciansNeeded;
}

export interface ActionLabels {
  /** No response yet. */
  respond: string;
  /** The button's text for each status of my participation; undefined = no button text (declined). */
  byStatus: Readonly<Record<Exclude<ParticipationStatus, 'withdrawn'>, string>>;
  withdraw: string;
}

/** The button texts from product §13.2. */
export function actionLabels(opportunity: Opportunity): ActionLabels {
  const kind = participationKindFor(opportunity);
  if (kind === 'application') {
    return {
      respond: opportunity.type === 'replacement' ? 'Apply to sub' : 'Apply',
      byStatus: { pending: 'Applied · Pending', confirmed: 'Accepted', waitlisted: 'Waitlisted', declined: 'Not selected' },
      withdraw: 'Withdraw application',
    };
  }
  if (kind === 'rsvp') {
    return { respond: 'RSVP', byStatus: { pending: 'Going', confirmed: 'Going', waitlisted: 'Waitlisted', declined: 'Not going' }, withdraw: 'Not going' };
  }
  const confirmed = opportunity.type === 'jam' ? 'You’re in' : 'Registered';
  return {
    respond: opportunity.type === 'jam' ? 'Join the jam' : 'Register',
    byStatus: { pending: confirmed, confirmed, waitlisted: 'Waitlisted', declined: 'Not registered' },
    withdraw: 'Unregister',
  };
}

/** "3 of 4 spots filled"; with no limit, "12 going" or "12 registered". */
export function formatSpots(opportunity: Opportunity, spots: Spots): string {
  if (spots.total !== null) return `${String(spots.confirmed)} of ${pluralize(spots.total, 'spot')} filled`;
  return participationKindFor(opportunity) === 'rsvp' ? `${String(spots.confirmed)} going` : `${String(spots.confirmed)} registered`;
}

/** The status badge; open has none. */
export const STATUS_BADGES: Readonly<Record<OpportunityStatus, string | undefined>> = {
  open: undefined,
  full: 'Full',
  waitlist: 'Waitlist open',
  postponed: 'Postponed',
  cancelled: 'Cancelled',
};

/** Whether responses are past their deadline. */
export const isDeadlinePassed = (opportunity: Pick<Opportunity, 'deadline'>, now: Date): boolean =>
  opportunity.deadline !== undefined && Date.parse(opportunity.deadline) <= now.getTime();

/** "Apply by Sun, Jan 3", or "Applications closed" once it has passed. Undefined without a deadline. */
export function formatDeadline(opportunity: Opportunity, { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {}): string | undefined {
  const { deadline } = opportunity;
  if (!deadline) return undefined;
  const kind = participationKindFor(opportunity);
  if (isDeadlinePassed(opportunity, now)) return kind === 'application' ? 'Applications closed' : kind === 'rsvp' ? 'RSVPs closed' : 'Registration closed';
  const verb = kind === 'application' ? 'Apply' : kind === 'rsvp' ? 'RSVP' : 'Register';
  return `${verb} by ${formatDate(deadline, viewerZone, now)}`;
}

/** The notice for a postponed or cancelled opportunity (product §13.3); undefined otherwise. */
export function formatStatusNotice(opportunity: Opportunity, { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {}): string | undefined {
  const note = opportunity.statusNote;
  if (opportunity.status === 'cancelled') {
    const on = note ? ` on ${formatDate(note.changedAt, viewerZone, now)}` : '';
    return `Cancelled by the organizer${on}${note?.reason ? `: ${note.reason}` : ''}`;
  }
  if (opportunity.status === 'postponed') {
    if (note?.dateTba || !opportunity.startsAt) return `Postponed: new date to be announced${note?.reason ? `. ${note.reason}` : ''}`;
    const from = note?.previousStartsAt ? `from ${formatDate(note.previousStartsAt, viewerZone, now)} ` : '';
    return `Moved ${from}to ${formatDate(opportunity.startsAt, viewerZone, now)}${note?.reason ? `. ${note.reason}` : ''}`;
  }
  return undefined;
}

/**
 * Why a new response isn't possible, or undefined if it is (product §13.3). The service enforces the
 * same rules; the screen uses this to show the reason in place of the button.
 */
export function responseClosedReason(opportunity: Opportunity, now: Date): string | undefined {
  if (opportunity.status === 'cancelled') return 'Cancelled';
  if (opportunity.status === 'postponed' && opportunity.statusNote?.dateTba) return 'Responses paused until the new date is set';
  if (opportunity.startsAt && Date.parse(opportunity.startsAt) <= now.getTime()) return 'This date has passed';
  if (isDeadlinePassed(opportunity, now)) return formatDeadline(opportunity, { now });
  if (opportunity.status === 'full') return 'Full';
  return undefined;
}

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


type Scheduled = Pick<Opportunity, 'startsAt'> & Partial<Pick<Opportunity, 'status' | 'statusNote'>>;

/** When it starts, or undefined when it has no date: undated, or postponed to a date to be announced. */
export function scheduledStart(opportunity: Scheduled): string | undefined {
  if (opportunity.status === 'postponed' && opportunity.statusNote?.dateTba) return undefined;
  return opportunity.startsAt;
}

/**
 * "Sat, Jan 9 · 8:00–11:00 PM" in the viewer's time zone, with the year when it isn't this year,
 * plus the venue's local time when it's elsewhere (formatWhen), "Date to be announced" while a
 * postponement has no new date, or "Flexible dates" when there's no date.
 */
export function formatEventWhen(
  opportunity: Pick<Opportunity, 'startsAt' | 'endsAt' | 'timeZone' | 'format'> & Partial<Pick<Opportunity, 'status' | 'statusNote'>>,
  { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {},
): string {
  if (opportunity.startsAt && !scheduledStart(opportunity)) return 'Date to be announced';
  if (!opportunity.startsAt) return 'Flexible dates';
  return formatWhen(opportunity.startsAt, opportunity.endsAt, {
    viewerZone,
    eventZone: opportunity.timeZone,
    // Online ones have no venue clock worth showing.
    showEventZone: opportunity.format !== 'online',
    now,
  });
}

/**
 * True when the event's date is before today, both in the viewer's zone. Opportunities without a
 * date, or waiting for a new one, never pass.
 */
export function isPastOpportunity(opportunity: Scheduled, { now = new Date(), viewerZone = viewerTimeZone() }: WhenOptions = {}): boolean {
  const startsAt = scheduledStart(opportunity);
  return startsAt !== undefined && utcToZonedParts(startsAt, viewerZone).date < todayIn(viewerZone, now);
}

/** "Blue Lantern Room, Brooklyn, NY", "Online", or "Manchester, UK · and online". */
export function formatPlace(opportunity: Pick<Opportunity, 'format' | 'location'>): string {
  if (opportunity.format === 'online') return 'Online';
  if (opportunity.format === 'hybrid') return `${opportunity.location} · and online`;
  return opportunity.location;
}

/**
 * The status to show after my own change, before the next load: withdrawing my confirmed spot
 * frees it, so an automatically full one is open again (or stays waitlist when someone will be
 * promoted into it). Statuses the organizer set don't change.
 */
export function statusAfterMyChange(
  opportunity: Pick<Opportunity, 'status' | 'statusSource'> & { spots: Spots },
  loaded: ParticipationStatus | undefined,
  shown: ParticipationStatus | undefined,
): OpportunityStatus {
  if (opportunity.statusSource !== 'auto' || loaded !== 'confirmed' || shown === 'confirmed') return opportunity.status;
  if (opportunity.status === 'full') return 'open';
  if (opportunity.status === 'waitlist' && opportunity.spots.waitlisted === 0) return 'open';
  return opportunity.status;
}
