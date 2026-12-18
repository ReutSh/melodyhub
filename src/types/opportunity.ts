import type { User } from './user';

/** Musician Opportunities (specs/stage-1-improvements.md §8) and events (specs/product.md §13). */
export type OpportunityType = 'gig' | 'collaboration' | 'jam' | 'replacement' | 'event';
/** What an event is (product §13.1). Jam sessions stay their own type. */
export type EventKind = 'show' | 'workshop' | 'open_mic';
/** Where it happens. "Online" filters match online and hybrid. */
export type OpportunityFormat = 'in_person' | 'online' | 'hybrid';
/** product §13.3. */
export type OpportunityStatus = 'open' | 'full' | 'waitlist' | 'postponed' | 'cancelled';
/** Who set the status: automatic rules only change `auto` statuses. */
export type StatusSource = 'auto' | 'organizer';

/** The notice shown for a postponed or cancelled opportunity. */
export interface StatusNote {
  /** When the organizer made the change (UTC ISO). */
  changedAt: string;
  reason?: string;
  /** A postponement: where it was before. */
  previousStartsAt?: string;
  /** A postponement with the new date to be announced. */
  dateTba?: boolean;
}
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
  format: OpportunityFormat;
  /** A link for online or hybrid ones (optional). */
  onlineUrl?: string;
  /** When it starts: a UTC ISO-8601 instant (specs/product.md §16). */
  startsAt?: string;
  /** When it ends, UTC; after startsAt, on the same local day. */
  endsAt?: string;
  /** The IANA time zone where it happens, e.g. 'America/New_York'. Set whenever startsAt is. */
  timeZone?: string;
  /** Venue and city. Required in person or hybrid; empty for online ones. */
  location: string;
  /** When responses close (UTC ISO), before startsAt when there is one. */
  deadline?: string;
  /** When spots run out, new responses join a waitlist instead of being refused. */
  waitlistEnabled: boolean;
  status: OpportunityStatus;
  statusSource: StatusSource;
  statusNote?: StatusNote;
  contact: ContactMethod;
  /** ISO-8601 timestamp. */
  createdAt: string;
  updatedAt: string;
}

/** The four types that ask for musicians. */
interface MusicianOpportunityBase extends OpportunityBase {
  /** Spots: a whole number, 1–50. */
  musiciansNeeded: number;
  /** Instruments or roles. The minimum depends on the type (see OPPORTUNITY_TYPE_CONFIG). */
  roles: string[];
}

export interface GigOpportunity extends MusicianOpportunityBase {
  type: 'gig';
  startsAt: string;
  timeZone: string;
  compensation: Compensation;
}

export interface CollaborationOpportunity extends MusicianOpportunityBase {
  type: 'collaboration';
  genres: string[];
  compensation: Compensation;
}

export interface JamOpportunity extends MusicianOpportunityBase {
  type: 'jam';
  startsAt: string;
  timeZone: string;
  genres: string[];
  /** Cost to join, if any. */
  participationFee?: { amount: number; currency: Currency };
  /** Jams are never paid: set by the form, not asked. */
  compensation: UnpaidCompensation;
}

export interface ReplacementOpportunity extends MusicianOpportunityBase {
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

/** Something to attend: a show, a workshop or an open mic. */
export interface EventOpportunity extends OpportunityBase {
  type: 'event';
  eventKind: EventKind;
  startsAt: string;
  timeZone: string;
  genres: string[];
  /** Spots; null = no limit. */
  capacity: number | null;
  /** Information only: there's no ticketing. */
  price?: { amount: number; currency: Currency };
}

export type Opportunity = GigOpportunity | CollaborationOpportunity | JamOpportunity | ReplacementOpportunity | EventOpportunity;
export type MusicianOpportunity = Exclude<Opportunity, EventOpportunity>;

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

/** Fields the server sets, never the form. */
export type ServerOpportunityField =
  | 'id'
  | 'authorId'
  | 'createdAt'
  | 'updatedAt'
  | 'startsAt'
  | 'endsAt'
  | 'timeZone'
  | 'deadline'
  | 'status'
  | 'statusSource'
  | 'statusNote';

/** What createOpportunity and updateOpportunity accept: the time and deadline entered locally. */
export type OpportunityInput = DistributiveOmit<Opportunity, ServerOpportunityField> &
  LocalSchedule & {
    /** 'YYYY-MM-DD' in `timeZone`. */
    deadlineDate?: string;
    /** 'HH:mm'; defaults to 23:59. */
    deadlineTime?: string;
  };

export type ParticipationKind = 'application' | 'registration' | 'rsvp';
export type ParticipationStatus = 'pending' | 'confirmed' | 'waitlisted' | 'declined' | 'withdrawn';

/** One person's response to an opportunity (product §13.2). One per person per opportunity. */
export interface Participation {
  id: string;
  opportunityId: string;
  userId: string;
  kind: ParticipationKind;
  status: ParticipationStatus;
  /** Applications only: up to 500 characters. */
  message?: string;
  createdAt: string;
  updatedAt: string;
}

/** A bookmark, separate from taking part. */
export interface SavedItem {
  id: string;
  opportunityId: string;
  userId: string;
  createdAt: string;
}

export interface Spots {
  /** null = no limit. */
  total: number | null;
  confirmed: number;
  waitlisted: number;
  pending: number;
}

/** View model returned by services. */
export type OpportunityWithDetails = Opportunity & {
  author: User;
  spots: Spots;
  myParticipation?: Participation;
  savedByMe: boolean;
  isMine: boolean;
};

/** For the organizer's Manage screen. */
export type ParticipantWithUser = Participation & { user: User };

/** The hub's type filter: the five types, and event kinds on their own. */
export type TypeFilter = OpportunityType | EventKind;
export type OpportunitySort = 'soonest' | 'newest' | 'deadline';

/** Search, filters and sort (product §13.4). Every field is optional. */
export interface OpportunityQuery {
  q?: string;
  types?: TypeFilter[];
  genre?: string;
  location?: string;
  /** 'online' matches online and hybrid; 'in_person' matches in person and hybrid. */
  format?: 'online' | 'in_person';
  /** 'YYYY-MM-DD', inclusive, in the viewer's zone. */
  from?: string;
  to?: string;
  /** Include opportunities whose date has passed. */
  past?: boolean;
  sort?: OpportunitySort;
}

/** setOpportunityStatus's change. */
export type StatusChange =
  | { status: 'cancelled'; reason?: string }
  | { status: 'postponed'; startsAt?: string; endsAt?: string; timeZone?: string; reason?: string }
  | { status: 'open' | 'full' | 'waitlist' };
