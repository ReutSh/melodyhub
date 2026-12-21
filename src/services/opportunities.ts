import type {
  DistributiveOmit,
  Opportunity,
  OpportunityInput,
  OpportunityQuery,
  OpportunityWithDetails,
  ParticipantWithUser,
  Participation,
  ParticipationStatus,
  ServerOpportunityField,
  StatusChange,
  User,
} from '../types';
import { participationKindFor, responseClosedReason, spotsTotal } from '../utils/opportunity';
import { applyOpportunityQuery } from '../utils/opportunityQuery';
import { endsNextDay, OpportunityValidationError, validateOpportunityInput } from '../utils/opportunityValidation';
import type { KeptDates } from '../utils/opportunityValidation';
import { addDaysToDate, utcToZonedParts, zonedToUtc } from '../utils/time';
import { delay, simulateWrite } from './delay';
import { setMembership } from './membership';
import { nextOpportunityState } from './opportunityRules';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore, store } from './store';

/**
 * Opportunities and events (specs/stage-1.md §14.5, §14.7; product §13). Every rule is enforced here,
 * the way a server would, whatever the screen shows. Writes wait for the "server" first and change
 * the store only once it succeeds, so a failure leaves nothing to undo; the screens are optimistic.
 * Save is the exception: like Like, it goes through setMembership, which changes the store at once
 * and puts it back if the write fails.
 */

/** A rule the action breaks, with the message to show ("It’s full"). */
export class OpportunityRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpportunityRuleError';
  }
}

/** Someone other than the organizer tried an organizer-only action. */
export class OrganizerOnlyError extends Error {
  constructor() {
    super('Only the organizer can manage this opportunity');
    this.name = 'OrganizerOnlyError';
  }
}

export const MESSAGE_MAX = 500;
/** People with these statuses are "participants" (product §15). */
const ACTIVE: readonly ParticipationStatus[] = ['pending', 'confirmed', 'waitlisted'];

const byNewest = (a: Opportunity, b: Opportunity): number => b.createdAt.localeCompare(a.createdAt);

function findUser(userId: string): User {
  const user = store.users.find((candidate) => candidate.id === userId);
  if (!user) throw new Error(`User ${userId} is missing from the mock data`);
  return user;
}

function findOpportunity(id: string): Opportunity {
  const opportunity = store.opportunities.find((candidate) => candidate.id === id);
  if (!opportunity) throw new Error(`Opportunity ${id} doesn’t exist`);
  return opportunity;
}

const participationsOf = (opportunityId: string): Participation[] => store.participations.filter((p) => p.opportunityId === opportunityId);

/** Joins an opportunity with its author, spots and the current user's state, then deep-copies it. */
function toOpportunityWithDetails(opportunity: Opportunity): OpportunityWithDetails {
  const me = getCurrentUserId();
  const rows = participationsOf(opportunity.id);
  const count = (status: ParticipationStatus) => rows.filter((p) => p.status === status).length;
  const mine = rows.find((p) => p.userId === me);
  return structuredClone({
    ...opportunity,
    author: findUser(opportunity.authorId),
    spots: { total: spotsTotal(opportunity), confirmed: count('confirmed'), waitlisted: count('waitlisted'), pending: count('pending') },
    ...(mine ? { myParticipation: mine } : {}),
    savedByMe: store.savedItems.some((s) => s.opportunityId === opportunity.id && s.userId === me),
    isMine: opportunity.authorId === me,
  });
}

/** Every opportunity, newest first, for the feed. Synchronous: getFeed (feed.ts) adds the latency. */
export function allOpportunityDetails(): OpportunityWithDetails[] {
  return [...store.opportunities].sort(byNewest).map(toOpportunityWithDetails);
}

/** All opportunities, newest first. */
export async function getOpportunities(): Promise<OpportunityWithDetails[]> {
  await delay();
  return allOpportunityDetails();
}

/** The hub: search, filters and sort (product §13.4). Past ones only with `past: true`. */
export async function listOpportunities(query: OpportunityQuery = {}, now: Date = new Date()): Promise<OpportunityWithDetails[]> {
  await delay();
  return applyOpportunityQuery(store.opportunities, query, { now }).map(toOpportunityWithDetails);
}

/** Every genre in use, for the hub's genre filter. */
export async function listGenres(): Promise<string[]> {
  await delay();
  const genres = new Map<string, string>();
  for (const opportunity of store.opportunities) {
    if (!('genres' in opportunity)) continue;
    for (const genre of opportunity.genres) {
      const key = genre.toLocaleLowerCase('en');
      if (!genres.has(key)) genres.set(key, genre);
    }
  }
  return [...genres.values()].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

/** One opportunity, or `null` if it doesn't exist. */
export async function getOpportunityById(id: string): Promise<OpportunityWithDetails | null> {
  await delay();
  const opportunity = store.opportunities.find((candidate) => candidate.id === id);
  return opportunity ? toOpportunityWithDetails(opportunity) : null;
}

/** Runs a write once the "server" accepts it. A reset during the wait means it belongs to discarded data. */
async function write<T>(apply: () => T): Promise<T> {
  const generation = getStoreGeneration();
  await simulateWrite();
  if (getStoreGeneration() !== generation) throw new Error('The demo data was reset while saving');
  const result = apply();
  saveStore();
  return result;
}

/** Fails after the usual latency, as a server's refusal would. */
async function refuse(error: Error): Promise<never> {
  await delay();
  throw error;
}

/** Applies the automatic rules after a change: promotions, then the status. */
function applyRules(opportunity: Opportunity, now: Date, keepWaiting?: string): void {
  const { status, promotions } = nextOpportunityState(opportunity, store.participations, keepWaiting);
  for (const promoted of promotions) {
    promoted.status = 'confirmed';
    promoted.updatedAt = now.toISOString();
  }
  opportunity.status = status;
}

/** The opportunity, if `me` organizes it. Writes pass `me` as it was when the request started, as a server would. */
function organizerOf(id: string, me: string = getCurrentUserId()): Opportunity {
  const opportunity = findOpportunity(id);
  if (opportunity.authorId !== me) throw new OrganizerOnlyError();
  return opportunity;
}

// ---------------------------------------------------------------------------------------------
// Create and edit
// ---------------------------------------------------------------------------------------------

let created = 0;

const trimAll = (values: string[]): string[] => values.map((value) => value.trim()).filter(Boolean);

/**
 * What a server would store: text trimmed, empty optional values dropped, only the type's own
 * fields kept, and what the type decides set (a replacement's roles, a jam's unpaid compensation).
 * Validation runs on the result, so a value can't pass as blank and then be stored with spaces.
 */
function normalize(input: OpportunityInput): OpportunityInput {
  const optional = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);
  const format = input.format;
  const common = {
    title: input.title.trim(),
    description: input.description.trim(),
    format,
    location: format === 'online' ? '' : input.location.trim(),
    ...(format !== 'in_person' && optional(input.onlineUrl) ? { onlineUrl: optional(input.onlineUrl) } : {}),
    waitlistEnabled: input.waitlistEnabled,
    contact: input.contact.method === 'message' ? input.contact : { ...input.contact, value: input.contact.value.trim() },
    ...(optional(input.eventDate) ? { eventDate: optional(input.eventDate) } : {}),
    ...(optional(input.startTime) ? { startTime: optional(input.startTime) } : {}),
    ...(optional(input.endTime) ? { endTime: optional(input.endTime) } : {}),
    ...(optional(input.timeZone) ? { timeZone: optional(input.timeZone) } : {}),
    ...(optional(input.deadlineDate) ? { deadlineDate: optional(input.deadlineDate) } : {}),
    ...(optional(input.deadlineTime) ? { deadlineTime: optional(input.deadlineTime) } : {}),
  };
  // Required dates stay strings ('' if missing), so validation reports them.
  const eventDate = common.eventDate ?? '';
  const startTime = common.startTime ?? '';
  switch (input.type) {
    case 'gig':
      return { ...common, type: 'gig', musiciansNeeded: input.musiciansNeeded, eventDate, startTime, roles: trimAll(input.roles), compensation: input.compensation };
    case 'collaboration':
      return {
        ...common,
        type: 'collaboration',
        musiciansNeeded: input.musiciansNeeded,
        roles: trimAll(input.roles),
        genres: trimAll(input.genres),
        compensation: input.compensation,
      };
    case 'jam':
      return {
        ...common,
        type: 'jam',
        musiciansNeeded: input.musiciansNeeded,
        eventDate,
        startTime,
        roles: trimAll(input.roles),
        genres: trimAll(input.genres),
        compensation: { paid: false },
        ...(input.participationFee ? { participationFee: input.participationFee } : {}),
      };
    case 'replacement': {
      const replacedRole = input.replacedRole.trim();
      return {
        ...common,
        type: 'replacement',
        musiciansNeeded: input.musiciansNeeded,
        eventDate,
        startTime,
        replacedRole,
        roles: [replacedRole],
        originalGigDetails: input.originalGigDetails.trim(),
        compensation: input.compensation,
      };
    }
    case 'event':
      return {
        ...common,
        type: 'event',
        eventKind: input.eventKind,
        eventDate,
        startTime,
        genres: trimAll(input.genres),
        capacity: input.capacity,
        ...(input.price ? { price: input.price } : {}),
      };
  }
}

interface StoredTimes {
  startsAt?: string;
  endsAt?: string;
  timeZone?: string;
  deadline?: string;
}

/** Validates and splits an input into its stored fields and UTC times. Throws OpportunityValidationError. */
function prepare(
  input: OpportunityInput,
  now: Date,
  kept: KeptDates = {},
): { fields: DistributiveOmit<Opportunity, ServerOpportunityField>; times: StoredTimes } {
  const normalized = normalize(input);
  const errors = validateOpportunityInput(normalized, now, kept);
  if (Object.keys(errors).length > 0) throw new OpportunityValidationError(errors);
  const { eventDate, startTime, endTime, timeZone, deadlineDate, deadlineTime, ...fields } = normalized;
  // Validation guarantees a zone with every date, and a date for each dated type.
  const times: StoredTimes = {};
  if (timeZone && eventDate && startTime) {
    times.startsAt = zonedToUtc(eventDate, startTime, timeZone);
    // An end time earlier than the start is the next day (an overnight gig).
    if (endTime) times.endsAt = zonedToUtc(endsNextDay(startTime, endTime) ? addDaysToDate(eventDate, 1) : eventDate, endTime, timeZone);
    // Clock times can pass while instants don't, on the night the clocks spring forward (02:30 doesn't exist).
    if (times.endsAt && times.endsAt <= times.startsAt) {
      throw new OpportunityValidationError({ endTime: 'That end time comes before the start once the clocks change. Choose a later one.' });
    }
    times.timeZone = timeZone;
  }
  if (timeZone && deadlineDate) {
    times.deadline = zonedToUtc(deadlineDate, deadlineTime ?? '23:59', timeZone);
    times.timeZone = timeZone;
  }
  return { fields, times };
}

type Meta = Pick<Opportunity, 'id' | 'authorId' | 'createdAt' | 'updatedAt' | 'status' | 'statusSource' | 'statusNote'>;

/** The stored row. Every type but a collaboration must have a date; that's checked here, not assumed. */
function toStored(fields: DistributiveOmit<Opportunity, ServerOpportunityField>, times: StoredTimes, meta: Meta): Opportunity {
  const { statusNote, ...rest } = meta;
  const base = { ...times, ...rest, ...(statusNote ? { statusNote } : {}) };
  if (fields.type === 'collaboration') return { ...fields, ...base };
  const { startsAt, timeZone } = times;
  if (!startsAt || !timeZone) throw new Error(`A ${fields.type} needs a date and a start time`);
  return { ...fields, ...base, startsAt, timeZone };
}

/**
 * Publishes an opportunity as the current user. Validates like a server would, and rejects
 * with OpportunityValidationError (carrying the field errors) when the input is invalid.
 * The local date and times are stored as UTC instants plus the zone (specs/product.md §16).
 */
export async function createOpportunity(input: OpportunityInput, now: Date = new Date()): Promise<OpportunityWithDetails> {
  const authorId = getCurrentUserId();
  return write(() => {
    const { fields, times } = prepare(input, now);
    created += 1;
    const at = new Date().toISOString();
    const opportunity = toStored(fields, times, {
      id: `o-new-${Date.now().toString(36)}-${String(created)}`,
      authorId,
      createdAt: at,
      updatedAt: at,
      status: 'open',
      statusSource: 'auto',
    });
    store.opportunities.push(opportunity);
    return toOpportunityWithDetails(opportunity);
  });
}

/** Participants: pending, confirmed or waitlisted (product §15). */
const activeParticipants = (opportunityId: string): Participation[] => participationsOf(opportunityId).filter((p) => ACTIVE.includes(p.status));

/**
 * Saves the organizer's changes. The type can't change. A new date when there are participants is
 * recorded as a postponement, with the old date kept for the notice (product §13.3). Cancelled is final.
 */
export async function updateOpportunity(id: string, input: OpportunityInput, now: Date = new Date()): Promise<OpportunityWithDetails> {
  const me = getCurrentUserId();
  return write(() => {
    const current = organizerOf(id, me);
    if (current.status === 'cancelled') throw new OpportunityRuleError('A cancelled opportunity can’t be edited');
    if (input.type !== current.type) throw new OpportunityRuleError('The type can’t change once it’s published');
    // The saved date and deadline may stay as they are, even once they've passed.
    const day = (iso: string | undefined) => (iso && current.timeZone ? utcToZonedParts(iso, current.timeZone).date : undefined);
    const { fields, times } = prepare(input, now, { eventDate: day(current.startsAt), deadlineDate: day(current.deadline) });
    const moved = times.startsAt !== current.startsAt;
    const postpone = moved && current.startsAt !== undefined && activeParticipants(id).length > 0;
    let statusNote = current.statusNote;
    if (postpone) {
      // The date before the first postponement stays the one the notice names.
      const previous = current.status === 'postponed' ? (current.statusNote?.previousStartsAt ?? current.startsAt) : current.startsAt;
      statusNote = { changedAt: now.toISOString(), ...(previous ? { previousStartsAt: previous } : {}) };
    } else if (moved && current.status === 'postponed' && statusNote) {
      // A date to be announced, now set.
      statusNote = { ...statusNote, dateTba: false };
    }
    const next = toStored(fields, times, {
      id,
      authorId: current.authorId,
      createdAt: current.createdAt,
      updatedAt: now.toISOString(),
      status: postpone ? 'postponed' : current.status,
      statusSource: postpone ? 'organizer' : current.statusSource,
      ...(statusNote ? { statusNote } : {}),
    });
    const index = store.opportunities.findIndex((o) => o.id === id);
    store.opportunities[index] = next;
    applyRules(next, now);
    return toOpportunityWithDetails(next);
  });
}

/**
 * The organizer's status actions (product §13.5): Cancel (final), Postpone (a new date, or none yet),
 * Mark as full or waitlist, and Reopen, which hands the status back to the automatic rules.
 */
export async function setOpportunityStatus(id: string, change: StatusChange, now: Date = new Date()): Promise<OpportunityWithDetails> {
  const me = getCurrentUserId();
  return write(() => {
    const opportunity = organizerOf(id, me);
    if (opportunity.status === 'cancelled') throw new OpportunityRuleError('It’s cancelled: that’s final');
    const at = now.toISOString();
    const reason = 'reason' in change ? change.reason?.trim() : undefined;
    switch (change.status) {
      case 'cancelled':
        opportunity.status = 'cancelled';
        opportunity.statusSource = 'organizer';
        opportunity.statusNote = { changedAt: at, ...(reason ? { reason } : {}) };
        break;
      case 'postponed': {
        if (change.startsAt && Date.parse(change.startsAt) <= now.getTime()) throw new OpportunityRuleError('Choose a new date in the future');
        if (change.startsAt && change.endsAt && change.endsAt <= change.startsAt) throw new OpportunityRuleError('The end must be after the start');
        const previous = opportunity.status === 'postponed' ? (opportunity.statusNote?.previousStartsAt ?? opportunity.startsAt) : opportunity.startsAt;
        opportunity.status = 'postponed';
        opportunity.statusSource = 'organizer';
        opportunity.statusNote = {
          changedAt: at,
          ...(reason ? { reason } : {}),
          ...(previous ? { previousStartsAt: previous } : {}),
          ...(change.startsAt ? {} : { dateTba: true }),
        };
        if (change.startsAt) {
          // An undated collaboration takes the zone the new date was chosen in, so Edit can show it.
          if (!opportunity.timeZone && change.timeZone) opportunity.timeZone = change.timeZone;
          const length = opportunity.startsAt && opportunity.endsAt ? Date.parse(opportunity.endsAt) - Date.parse(opportunity.startsAt) : undefined;
          opportunity.startsAt = change.startsAt;
          if (change.endsAt) opportunity.endsAt = change.endsAt;
          else if (length !== undefined) opportunity.endsAt = new Date(Date.parse(change.startsAt) + length).toISOString();
          // A deadline after the new start would never close in time.
          if (opportunity.deadline && opportunity.deadline >= change.startsAt) delete opportunity.deadline;
        }
        break;
      }
      case 'open':
        opportunity.statusSource = 'auto';
        delete opportunity.statusNote;
        applyRules(opportunity, now);
        break;
      case 'full':
      case 'waitlist':
        opportunity.status = change.status;
        opportunity.statusSource = 'organizer';
        delete opportunity.statusNote;
        break;
    }
    opportunity.updatedAt = at;
    return toOpportunityWithDetails(opportunity);
  });
}

// ---------------------------------------------------------------------------------------------
// Responding and saving
// ---------------------------------------------------------------------------------------------

/** Why the current user can't respond now, or undefined. The same rules as the screen. */
function respondRefusal(opportunity: Opportunity, me: string, now: Date): string | undefined {
  if (opportunity.authorId === me) return 'You can’t respond to your own opportunity';
  const closed = responseClosedReason(opportunity, now);
  if (closed) return closed === 'Full' ? 'It’s full' : closed;
  const mine = participationsOf(opportunity.id).find((p) => p.userId === me);
  if (mine?.status === 'declined') return 'The organizer has already decided on your application';
  return undefined;
}

/**
 * Applies, registers or RSVPs as the current user (product §13.2): the kind comes from the type.
 * Applications wait for the organizer; registrations and RSVPs are confirmed while there are spots,
 * then join the waitlist if it's on. Responding again after withdrawing reuses the same row.
 * Idempotent while a response stands.
 */
export async function respondToOpportunity(id: string, { message }: { message?: string } = {}, now: Date = new Date()): Promise<Participation> {
  const me = getCurrentUserId();
  const refusal = respondRefusal(findOpportunity(id), me, now);
  if (refusal) return refuse(new OpportunityRuleError(refusal));
  const text = message?.trim();
  if (text && text.length > MESSAGE_MAX) return refuse(new OpportunityRuleError(`Keep the message to ${String(MESSAGE_MAX)} characters or fewer`));

  return write(() => {
    // Read again: an edit replaces the row, and spots may have gone while this was saving.
    const opportunity = findOpportunity(id);
    const again = respondRefusal(opportunity, me, now);
    if (again) throw new OpportunityRuleError(again);
    const rows = participationsOf(id);
    const existing = rows.find((p) => p.userId === me);
    if (existing && existing.status !== 'withdrawn') return structuredClone(existing);

    const kind = participationKindFor(opportunity);
    const total = spotsTotal(opportunity);
    const confirmed = rows.filter((p) => p.status === 'confirmed').length;
    const hasSpot = total === null || confirmed < total;
    let status: ParticipationStatus;
    if (kind === 'application') status = opportunity.status === 'waitlist' ? 'waitlisted' : 'pending';
    else if (hasSpot && opportunity.status !== 'waitlist') status = 'confirmed';
    else if (opportunity.waitlistEnabled || opportunity.status === 'waitlist') status = 'waitlisted';
    else throw new OpportunityRuleError('It’s full');

    const at = now.toISOString();
    const fields = { kind, status, updatedAt: at, ...(kind === 'application' && text ? { message: text } : {}) };
    let row: Participation;
    if (existing) {
      delete existing.message;
      // A new response joins the back of any waitlist.
      Object.assign(existing, fields, { createdAt: at });
      row = existing;
    } else {
      row = { id: `pa-${id}-${me}-${Date.now().toString(36)}`, opportunityId: id, userId: me, createdAt: at, ...fields };
      store.participations.push(row);
    }
    applyRules(opportunity, now);
    return structuredClone(row);
  });
}

/**
 * Withdraws the current user's application, registration or RSVP. A freed spot goes to the first
 * waitlisted registration (automatic statuses only). Resolves with the withdrawn row.
 */
export async function withdrawFromOpportunity(id: string, now: Date = new Date()): Promise<Participation> {
  const me = getCurrentUserId();
  const mine = () => participationsOf(id).find((p) => p.userId === me && p.status !== 'withdrawn' && p.status !== 'declined');
  if (!mine()) return refuse(new OpportunityRuleError('There’s nothing to withdraw'));
  return write(() => {
    const row = mine();
    if (!row) throw new OpportunityRuleError('There’s nothing to withdraw');
    row.status = 'withdrawn';
    row.updatedAt = now.toISOString();
    applyRules(findOpportunity(id), now);
    return structuredClone(row);
  });
}

/** Saves or unsaves for the current user: a bookmark, separate from taking part. Optimistic, like Like. */
export async function setOpportunitySaved(id: string, saved: boolean): Promise<{ saved: boolean }> {
  findOpportunity(id);
  const { on } = await setMembership({
    key: `saved:${id}`,
    read: () => store.savedItems,
    write: (rows) => (store.savedItems = rows),
    isTarget: (item) => item.opportunityId === id,
    make: (userId) => ({ id: `sv-${id}-${userId}`, opportunityId: id, userId, createdAt: new Date().toISOString() }),
    on: saved,
  });
  return { saved: on };
}

/**
 * "Remove from My Calendar" (product §14): withdraws my participation, if any, and unsaves it, in one
 * write. Offered on cancelled items, where there's nothing left to withdraw from on the page.
 */
export async function removeFromMyCalendar(id: string, now: Date = new Date()): Promise<void> {
  const me = getCurrentUserId();
  findOpportunity(id);
  await write(() => {
    const opportunity = findOpportunity(id);
    for (const row of participationsOf(id)) {
      if (row.userId !== me || row.status === 'withdrawn') continue;
      row.status = 'withdrawn';
      row.updatedAt = now.toISOString();
    }
    store.savedItems = store.savedItems.filter((s) => !(s.opportunityId === id && s.userId === me));
    if (opportunity.status !== 'cancelled') applyRules(opportunity, now);
  });
}

/** The card's writes, for screens to pass to OpportunityCard. */
export const opportunityActions = {
  respond: (id: string, options: { message?: string }) => respondToOpportunity(id, options),
  withdraw: (id: string) => withdrawFromOpportunity(id),
  setSaved: setOpportunitySaved,
};

// ---------------------------------------------------------------------------------------------
// Organizer
// ---------------------------------------------------------------------------------------------

/** Everyone who responded and hasn't withdrawn, oldest first, with their profile. Organizer only. */
export async function getParticipants(id: string): Promise<ParticipantWithUser[]> {
  await delay();
  organizerOf(id);
  return structuredClone(
    participationsOf(id)
      .filter((p) => p.status !== 'withdrawn')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((p) => ({ ...p, user: findUser(p.userId) })),
  );
}

/** How many people a postponement or cancellation notifies: participants and savers, once each. */
export async function countPeopleToNotify(id: string): Promise<number> {
  await delay();
  const opportunity = organizerOf(id);
  const people = new Set([
    ...activeParticipants(id).map((p) => p.userId),
    ...store.savedItems.filter((s) => s.opportunityId === id).map((s) => s.userId),
  ]);
  people.delete(opportunity.authorId);
  return people.size;
}

/**
 * Approve, decline or waitlist someone (product §13.5). Organizer only. Confirming needs a free spot.
 * Then the automatic rules run: confirming the last spot fills it, declining someone frees one.
 */
export async function setParticipationStatus(
  participationId: string,
  status: 'confirmed' | 'declined' | 'waitlisted',
  now: Date = new Date(),
): Promise<Participation> {
  const me = getCurrentUserId();
  return write(() => {
    const row = store.participations.find((p) => p.id === participationId);
    if (!row) throw new Error(`Participation ${participationId} doesn’t exist`);
    const opportunity = organizerOf(row.opportunityId, me);
    if (opportunity.status === 'cancelled') throw new OpportunityRuleError('It’s cancelled: that’s final');
    if (row.status === 'withdrawn') throw new OpportunityRuleError(`${findUser(row.userId).name} has withdrawn`);
    if (row.status === status) return structuredClone(row);
    const total = spotsTotal(opportunity);
    const confirmed = participationsOf(opportunity.id).filter((p) => p.status === 'confirmed').length;
    if (status === 'confirmed' && total !== null && confirmed >= total) {
      throw new OpportunityRuleError('Every spot is filled. Decline or waitlist someone first.');
    }
    row.status = status;
    row.updatedAt = now.toISOString();
    applyRules(opportunity, now, status === 'waitlisted' ? row.id : undefined);
    return structuredClone(row);
  });
}
