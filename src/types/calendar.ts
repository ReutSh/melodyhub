import type { OpportunityStatus, OpportunityType } from './opportunity';

/** The calendar's views (specs/stage-1.md §14.6). Agenda is a list grouped by day. */
export type CalendarView = 'month' | 'week' | 'agenda';

/** My Calendar's labels (product §14): one per item, from my participation, or "saved". */
export type CalendarLabel = 'applied' | 'accepted' | 'registered' | 'going' | 'waitlisted' | 'declined' | 'saved';

/** My Calendar's agenda tabs. */
export type CalendarPeriod = 'upcoming' | 'past';

/** One thing on a calendar: when an opportunity happens, or its deadline. */
export interface CalendarItem {
  /** Unique per item: "o12", or "o12-deadline". */
  id: string;
  opportunityId: string;
  kind: 'start' | 'deadline';
  /** For a deadline: "Deadline: RSVP for Late-night jazz showcase". */
  title: string;
  /** UTC ISO; null = "date to be announced". */
  startsAt: string | null;
  endsAt?: string;
  type: OpportunityType;
  /** Cancelled items are crossed out. */
  status: OpportunityStatus;
  /** My Calendar only. */
  label?: CalendarLabel;
  /** "Cancelled by the organizer: Venue flooded", "Moved from Sat, Jan 9". */
  notice?: string;
  /** The opportunity page. */
  href: string;
}

/** A range of instants, UTC ISO, `to` exclusive. */
export interface CalendarRange {
  from: string;
  to: string;
}

/** An .ics file, ready for the screen to download. */
export interface IcsFile {
  filename: string;
  content: string;
}
