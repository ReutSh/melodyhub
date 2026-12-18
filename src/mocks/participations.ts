import type { DemoClock } from '../services/demo/clock';
import type { Participation, ParticipationKind, ParticipationStatus, SavedItem } from '../types';

type Row = [id: string, opportunityId: string, userId: string, kind: ParticipationKind, status: ParticipationStatus, daysAgo: number, message?: string];

/**
 * Who responded to what (specs/stage-1.md §14.8). Lena (u1) has a confirmed registration (o13), a
 * confirmed RSVP (o19), a pending application (o3), a waitlisted registration (o15), a declined
 * application (o18) and an RSVP to a cancelled event (o14). Marisol's gig o18 has five pending
 * applicants; her open mic o16 is one spot from full. Organizers never respond to their own.
 */
const ROWS: readonly Row[] = [
  ['pa1', 'o1', 'u2', 'application', 'pending', 1.4, 'Upright is my main instrument; happy to send recordings.'],
  ['pa2', 'o1', 'u4', 'application', 'pending', 1.3],
  ['pa3', 'o3', 'u1', 'application', 'pending', 2.1, 'I write R&B toplines and record at home. Would love to hear the beats.'],
  ['pa4', 'o3', 'u3', 'application', 'pending', 2],
  ['pa5', 'o5', 'u2', 'registration', 'confirmed', 3.9],
  ['pa6', 'o5', 'u7', 'registration', 'confirmed', 3.8],
  ['pa7', 'o6', 'u8', 'registration', 'confirmed', 9.8],
  ['pa8', 'o6', 'u3', 'registration', 'confirmed', 9],
  ['pa9', 'o6', 'u9', 'registration', 'waitlisted', 8],
  ['pa10', 'o7', 'u4', 'application', 'pending', 1],
  ['pa11', 'o9', 'u8', 'application', 'pending', 6.7],
  ['pa12', 'o9', 'u5', 'application', 'confirmed', 5.9],
  ['pa13', 'o11', 'u3', 'rsvp', 'confirmed', 2.5],
  ['pa14', 'o12', 'u2', 'registration', 'confirmed', 5],
  ['pa15', 'o12', 'u5', 'registration', 'confirmed', 4],
  ['pa16', 'o13', 'u1', 'registration', 'confirmed', 6],
  ['pa17', 'o13', 'u7', 'registration', 'confirmed', 5.5],
  ['pa18', 'o14', 'u1', 'rsvp', 'confirmed', 10],
  ['pa19', 'o14', 'u2', 'rsvp', 'confirmed', 9],
  ['pa20', 'o15', 'u2', 'registration', 'confirmed', 8.5],
  ['pa21', 'o15', 'u3', 'registration', 'confirmed', 8],
  ['pa22', 'o15', 'u4', 'registration', 'confirmed', 7.5],
  ['pa23', 'o15', 'u1', 'registration', 'waitlisted', 6.5],
  ['pa24', 'o16', 'u2', 'registration', 'confirmed', 4],
  ['pa25', 'o16', 'u3', 'registration', 'confirmed', 3.5],
  ['pa26', 'o16', 'u5', 'registration', 'confirmed', 3],
  ['pa27', 'o17', 'u2', 'registration', 'confirmed', 6.5],
  ['pa28', 'o17', 'u4', 'registration', 'confirmed', 6],
  ['pa29', 'o17', 'u7', 'registration', 'confirmed', 5],
  ['pa30', 'o18', 'u2', 'application', 'pending', 4.8, 'I play trumpet and flugelhorn, and I sight-read.'],
  ['pa31', 'o18', 'u3', 'application', 'pending', 4.5, 'Tenor is my second instrument, but a strong one.'],
  ['pa32', 'o18', 'u5', 'application', 'pending', 4],
  ['pa33', 'o18', 'u7', 'application', 'pending', 3.2, 'Trombone, ten years of function gigs.'],
  ['pa34', 'o18', 'u9', 'application', 'pending', 2.6],
  ['pa35', 'o18', 'u1', 'application', 'declined', 4.9, 'I can cover tenor and flute doubles.'],
  ['pa36', 'o19', 'u1', 'rsvp', 'confirmed', 12],
  ['pa37', 'o19', 'u3', 'rsvp', 'confirmed', 11],
  ['pa38', 'o22', 'u1', 'rsvp', 'confirmed', 15],
  ['pa39', 'o24', 'u1', 'application', 'confirmed', 18],
];

const DAY_MINUTES = 24 * 60;

export function buildParticipations(t: DemoClock): Participation[] {
  return ROWS.map(([id, opportunityId, userId, kind, status, daysAgo, message]) => {
    const createdAt = t.ago({ minutes: Math.round(daysAgo * DAY_MINUTES) });
    return { id, opportunityId, userId, kind, status, ...(message ? { message } : {}), createdAt, updatedAt: createdAt };
  });
}

/** Lena's bookmarks (at least 3, one on something she joined), and others' so Marisol's counts include savers. */
export function buildSavedItems(t: DemoClock): SavedItem[] {
  const rows: [string, string, string, number][] = [
    ['sv1', 'o19', 'u1', 11],
    ['sv2', 'o9', 'u1', 5],
    ['sv3', 'o2', 'u1', 3],
    ['sv4', 'o21', 'u1', 9],
    ['sv5', 'o18', 'u4', 2],
    ['sv6', 'o16', 'u7', 1],
  ];
  return rows.map(([id, opportunityId, userId, daysAgo]) => ({ id, opportunityId, userId, createdAt: t.ago({ days: daysAgo }) }));
}
