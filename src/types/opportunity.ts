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
  /** "Message me on MelodyHub" (messaging arrives in Stage 3). */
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
  /** Local calendar date, 'YYYY-MM-DD'. */
  eventDate?: string;
  /** 'HH:mm', 24-hour. */
  startTime?: string;
  /** 'HH:mm'; after startTime. */
  endTime?: string;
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
  eventDate: string;
  startTime: string;
  compensation: Compensation;
}

export interface CollaborationOpportunity extends OpportunityBase {
  type: 'collaboration';
  genres: string[];
  compensation: Compensation;
}

export interface JamOpportunity extends OpportunityBase {
  type: 'jam';
  eventDate: string;
  startTime: string;
  genres: string[];
  /** Cost to join, if any. */
  participationFee?: { amount: number; currency: Currency };
  /** Jams are never paid: set by the form, not asked. */
  compensation: UnpaidCompensation;
}

export interface ReplacementOpportunity extends OpportunityBase {
  type: 'replacement';
  eventDate: string;
  startTime: string;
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

/** What createOpportunity accepts: everything except server-assigned fields. */
export type OpportunityInput = DistributiveOmit<Opportunity, 'id' | 'authorId' | 'createdAt'>;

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
