import type { Opportunity, OpportunityQuery, OpportunitySort, TypeFilter } from '../types';
import { isPastOpportunity, scheduledStart, TYPE_FILTER_LABELS, TYPE_FILTERS } from './opportunity';
import { formatDate, parseDateParts, utcToZonedParts, viewerTimeZone } from './time';

/**
 * The hub's search, filters and sort (specs/product.md §13.4), and their URL form
 * (`?q=jazz&type=event,jam&genre=jazz&format=online&from=2027-01-01&sort=soonest`). Pure.
 */

export const SORTS: readonly { value: OpportunitySort; label: string }[] = [
  { value: 'soonest', label: 'Soonest' },
  { value: 'newest', label: 'Newest' },
  { value: 'deadline', label: 'Deadline' },
];
export const DEFAULT_SORT: OpportunitySort = 'soonest';

interface QueryOptions {
  now?: Date;
  viewerZone?: string;
}

const words = (text: string): string[] => text.toLocaleLowerCase('en').split(/\s+/).filter(Boolean);

function matchesType(opportunity: Opportunity, types: readonly TypeFilter[]): boolean {
  return types.some((type) => {
    if (type === opportunity.type) return true;
    return opportunity.type === 'event' && type === opportunity.eventKind;
  });
}

const genresOf = (opportunity: Opportunity): string[] => ('genres' in opportunity ? opportunity.genres : []);
const rolesOf = (opportunity: Opportunity): string[] => ('roles' in opportunity ? opportunity.roles : []);

/** Whether one opportunity passes the search and every filter. */
export function matchesQuery(opportunity: Opportunity, query: OpportunityQuery, { now = new Date(), viewerZone = viewerTimeZone() }: QueryOptions = {}): boolean {
  if (!query.past && isPastOpportunity(opportunity, { now, viewerZone })) return false;
  if (query.types?.length && !matchesType(opportunity, query.types)) return false;
  if (query.q) {
    const haystack = [opportunity.title, opportunity.description, ...rolesOf(opportunity), ...genresOf(opportunity)].join(' ').toLocaleLowerCase('en');
    if (!words(query.q).every((word) => haystack.includes(word))) return false;
  }
  if (query.genre) {
    const genre = query.genre.toLocaleLowerCase('en');
    if (!genresOf(opportunity).some((g) => g.toLocaleLowerCase('en') === genre)) return false;
  }
  if (query.location?.trim()) {
    const place = query.location.trim().toLocaleLowerCase('en');
    if (!opportunity.location.toLocaleLowerCase('en').includes(place)) return false;
  }
  if (query.format === 'online' && opportunity.format === 'in_person') return false;
  if (query.format === 'in_person' && opportunity.format === 'online') return false;
  if (query.from || query.to) {
    // Dates are days in the viewer's zone; undated ones (and "to be announced") don't match a date range.
    const startsAt = scheduledStart(opportunity);
    if (!startsAt) return false;
    const day = utcToZonedParts(startsAt, viewerZone).date;
    if (query.from && day < query.from) return false;
    if (query.to && day > query.to) return false;
  }
  return true;
}

const byTime = (a: string | undefined, b: string | undefined): number => {
  if (a === b) return 0;
  if (a === undefined) return 1; // missing values last
  if (b === undefined) return -1;
  return a.localeCompare(b);
};

/** Soonest (undated last), Newest (by creation), Deadline (closing soonest; none last). Ties: soonest, then newest. */
export function sortOpportunities<T extends Opportunity>(list: readonly T[], sort: OpportunitySort = DEFAULT_SORT): T[] {
  const newest = (a: T, b: T) => b.createdAt.localeCompare(a.createdAt);
  const soonest = (a: T, b: T) => byTime(scheduledStart(a), scheduledStart(b)) || newest(a, b);
  const compare: Record<OpportunitySort, (a: T, b: T) => number> = {
    soonest,
    newest: (a, b) => newest(a, b) || soonest(a, b),
    deadline: (a, b) => byTime(a.deadline, b.deadline) || soonest(a, b),
  };
  return [...list].sort(compare[sort]);
}

export function applyOpportunityQuery<T extends Opportunity>(list: readonly T[], query: OpportunityQuery, options: QueryOptions = {}): T[] {
  return sortOpportunities(
    list.filter((opportunity) => matchesQuery(opportunity, query, options)),
    query.sort,
  );
}

const isTypeFilter = (value: string): value is TypeFilter => (TYPE_FILTERS as readonly string[]).includes(value);
const isSort = (value: string): value is OpportunitySort => SORTS.some((sort) => sort.value === value);
const isDate = (value: string | null): value is string => value !== null && parseDateParts(value) !== undefined;

/** Reads the URL; unknown or malformed values are ignored, so a hand-edited link still works. */
export function parseOpportunityQuery(params: URLSearchParams): OpportunityQuery {
  const query: OpportunityQuery = {};
  const q = params.get('q')?.trim();
  if (q) query.q = q;
  const types = (params.get('type') ?? '').split(',').filter(isTypeFilter);
  if (types.length) query.types = [...new Set(types)];
  const genre = params.get('genre')?.trim();
  if (genre) query.genre = genre;
  const location = params.get('location')?.trim();
  if (location) query.location = location;
  const format = params.get('format');
  if (format === 'online' || format === 'in_person') query.format = format;
  const from = params.get('from');
  if (isDate(from)) query.from = from;
  const to = params.get('to');
  if (isDate(to)) query.to = to;
  if (params.get('past') === '1') query.past = true;
  const sort = params.get('sort');
  if (sort && isSort(sort) && sort !== DEFAULT_SORT) query.sort = sort;
  return query;
}

/** The URL form, in a stable order, leaving out defaults. */
export function toSearchParams(query: OpportunityQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.types?.length) params.set('type', query.types.join(','));
  if (query.genre) params.set('genre', query.genre);
  if (query.location) params.set('location', query.location);
  if (query.format) params.set('format', query.format);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.past) params.set('past', '1');
  if (query.sort && query.sort !== DEFAULT_SORT) params.set('sort', query.sort);
  return params;
}

export interface FilterChip {
  key: string;
  label: string;
  /** The query with this filter removed. */
  without: OpportunityQuery;
}

const FORMAT_LABELS = { online: 'Online', in_person: 'In person' } as const;

/** One removable chip per active filter (the search and sort aren't chips). */
export function filterChips(query: OpportunityQuery): FilterChip[] {
  const chips: FilterChip[] = [];
  for (const type of query.types ?? []) {
    const rest = (query.types ?? []).filter((t) => t !== type);
    chips.push({ key: `type-${type}`, label: TYPE_FILTER_LABELS[type], without: { ...query, types: rest.length ? rest : undefined } });
  }
  const single = (key: 'genre' | 'location' | 'from' | 'to' | 'format' | 'past', label: string) => {
    chips.push({ key, label, without: { ...query, [key]: undefined } });
  };
  if (query.genre) single('genre', `Genre: ${query.genre}`);
  if (query.location) single('location', `Near: ${query.location}`);
  if (query.format) single('format', FORMAT_LABELS[query.format]);
  // A day as written in the URL, read as that day: noon UTC is the same date in every zone near it.
  const day = (date: string) => formatDate(`${date}T12:00:00Z`, 'UTC');
  if (query.from) single('from', `From ${day(query.from)}`);
  if (query.to) single('to', `Until ${day(query.to)}`);
  if (query.past) single('past', 'Including past');
  return chips;
}

/** What "Clear all" and "Clear filters" leave: every filter goes; the search and sort stay. */
export const clearFilters = (query: OpportunityQuery): OpportunityQuery => ({ ...(query.q ? { q: query.q } : {}), ...(query.sort ? { sort: query.sort } : {}) });
