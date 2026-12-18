import { TZDate } from '@date-fns/tz';
import ical, { ICalEventStatus } from 'ical-generator';
import type { CalendarItem, CalendarLabel, Opportunity } from '../types';
import type { ExportOptions } from './calendar';
import { vtimezone } from './icsZones';
import { getCurrentUserId } from './session';
import { store } from './store';

// The .ics writer (product §14.1). calendar.ts loads it only when someone exports, so
// ical-generator and the zone definitions stay out of the main bundle.

/** Where it is: the venue, the online link, or both. */
function icsLocation(opportunity: Opportunity): string {
  const online = opportunity.onlineUrl ?? 'Online';
  if (opportunity.format === 'online') return online;
  if (opportunity.format === 'hybrid') return `${opportunity.location} · ${online}`;
  return opportunity.location;
}

/** CONFIRMED, TENTATIVE (pending or waitlisted), or CANCELLED. */
function icsStatus(opportunity: Opportunity, label: CalendarLabel | undefined): ICalEventStatus {
  if (opportunity.status === 'cancelled') return ICalEventStatus.CANCELLED;
  if (label === 'applied' || label === 'waitlisted') return ICalEventStatus.TENTATIVE;
  return ICalEventStatus.CONFIRMED;
}

/**
 * Seconds from publishing to the last change, to the opportunity or to my response (which can move
 * it from TENTATIVE to CONFIRMED), so it grows with every change and apps replace their copy.
 */
function sequenceOf(opportunity: Opportunity): number {
  const me = getCurrentUserId();
  const changes = store.participations
    .filter((p) => p.opportunityId === opportunity.id && p.userId === me)
    .map((p) => Date.parse(p.updatedAt));
  const last = Math.max(Date.parse(opportunity.updatedAt), ...changes);
  return Math.max(0, Math.round((last - Date.parse(opportunity.createdAt)) / 1000));
}

/**
 * Builds the file: one VEVENT per dated item, each with a stable UID, a SEQUENCE that grows with
 * every change, its STATUS, and times in the opportunity's own zone (TZID) with a VTIMEZONE for each.
 */
export function buildIcs(items: CalendarItem[], name: string, { baseUrl, now = new Date() }: ExportOptions): string {
  const calendar = ical({ name, prodId: { company: 'MelodyHub', product: 'MelodyHub', language: 'EN' } });
  calendar.timezone({ name: null, generator: vtimezone });
  const origin = baseUrl.replace(/\/+$/, '');
  for (const item of items) {
    if (item.startsAt === null) continue; // "to be announced": nothing to put in a calendar yet
    if (item.label === 'declined') continue; // not selected: it isn't happening for me
    const opportunity = store.opportunities.find((o) => o.id === item.opportunityId);
    if (!opportunity) continue;
    // Times are written in the zone where it happens; TZDate gives ical-generator that zone's clock.
    // A zone with no definition (a legacy alias) is written in UTC instead, which every app reads.
    const zone = opportunity.timeZone && vtimezone(opportunity.timeZone) ? opportunity.timeZone : undefined;
    const url = `${origin}${item.href}`;
    const cancelled = opportunity.status === 'cancelled';
    calendar.createEvent({
      id: `${item.id}@melodyhub`,
      sequence: sequenceOf(opportunity),
      stamp: now,
      ...(zone
        ? { start: new TZDate(item.startsAt, zone), ...(item.endsAt ? { end: new TZDate(item.endsAt, zone) } : {}), timezone: zone }
        : { start: new Date(item.startsAt), ...(item.endsAt ? { end: new Date(item.endsAt) } : {}) }),
      summary: cancelled ? `Cancelled: ${item.title}` : item.title,
      description: `${item.notice ? `${item.notice}\n\n` : ''}${opportunity.description}\n\n${url}`,
      location: icsLocation(opportunity),
      url,
      status: icsStatus(opportunity, item.label),
    });
  }
  return calendar.toString();
}
