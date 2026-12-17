import type { User } from './user';

/** Musician Opportunities (specs/stage-1-improvements.md §8). */
export type OpportunityType = 'gig' | 'collaboration' | 'jam' | 'replacement';
export type Currency = 'USD' | 'EUR' | 'GBP' | 'ILS' | 'CAD' | 'AUD';
export type PaymentBasis = 'per-musician' | 'per-performance' | 'hourly' | 'daily' | 'flat-fee';

export interface PaidCompensation {
  paid: true;
  amount: number;
  currency: Currency;
  basis: PaymentBasis;
}

export interface UnpaidCompensation {
  paid: false;
}

export type Compensation = PaidCompensation | UnpaidCompensation;

export type ContactMethod =
  /** "Message me on MelodyHub" (messaging arrives with specs/stage-1.md §14). */
  | { method: 'message' }
  | { method: 'email'; value: string }
  | { method: 'phone'; value: string };

interface OpportunityBase {
  id: string;
  authorId: string;
  /** 5–100 characters. */
  title: string;
  /** 20–2000 characters. */
  description: string;
  /** When it starts: a UTC ISO-8601 instant (specs/product.md §16). */
  startsAt?: string;
  /** When it ends, UTC; after startsAt, on the same local day. */
  endsAt?: string;
  /** The IANA time zone where it happens, e.g. 'America/New_York'. Set whenever startsAt is. */
  timeZone?: string;
  /** Venue and city, or "Remote". */
  location: string;
  /** Whole number, 1–50. */
  musiciansNeeded: number;
  /** Instruments or roles. The minimum depends on the type (see OPPORTUNITY_TYPE_CONFIG). */
  roles: string[];
  contact: ContactMethod;
  /** ISO-8601 timestamp. */
  createdAt: string;
}

export interface GigOpportunity extends OpportunityBase {
  type: 'gig';
  startsAt: string;
  timeZone: string;
  compensation: Compensation;
}

export interface CollaborationOpportunity extends OpportunityBase {
  type: 'collaboration';
  genres: string[];
  compensation: Compensation;
}

export interface JamOpportunity extends OpportunityBase {
  type: 'jam';
  startsAt: string;
  timeZone: string;
  genres: string[];
  /** Cost to join, if any. */
  participationFee?: { amount: number; currency: Currency };
  /** Jams are never paid: set by the form, not asked. */
  compensation: UnpaidCompensation;
}

export interface ReplacementOpportunity extends OpportunityBase {
  type: 'replacement';
  startsAt: string;
  timeZone: string;
  /** The instrument or role being replaced; `roles` is always `[replacedRole]`. */
  replacedRole: string;
  /** Set list, dress code, rehearsal, etc. (10–1000 characters). */
  originalGigDetails: string;
  /** Mandatory: the type system forbids an unpaid replacement. */
  compensation: PaidCompensation;
}

export type Opportunity = GigOpportunity | CollaborationOpportunity | JamOpportunity | ReplacementOpportunity;

/** Omit that keeps the union: applies Omit to each member separately. */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * When it happens, the way people enter it: a local date and times in `timeZone`.
 * createOpportunity converts it to UTC `startsAt` / `endsAt`.
 */
export interface LocalSchedule {
  /** 'YYYY-MM-DD' in `timeZone`. */
  eventDate?: string;
  /** 'HH:mm', 24-hour. */
  startTime?: string;
  /** 'HH:mm'; after startTime. */
  endTime?: string;
  /** IANA zone; required with a date. */
  timeZone?: string;
}

/** What createOpportunity accepts: everything except server-assigned fields, with the time entered locally. */
export type OpportunityInput = DistributiveOmit<Opportunity, 'id' | 'authorId' | 'createdAt' | 'startsAt' | 'endsAt' | 'timeZone'> &
  LocalSchedule;

/** Someone saying "I'm interested" (or applying, or joining) on an opportunity. */
export interface OpportunityInterest {
  id: string;
  opportunityId: string;
  userId: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
}

/** View model returned by services. */
export type OpportunityWithDetails = Opportunity & {
  author: User;
  interestedCount: number;
  interestedByCurrentUser: boolean;
};
