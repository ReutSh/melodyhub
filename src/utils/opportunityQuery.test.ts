import { describe, expect, it } from 'vitest';
import { clearFilters, filterChips, parseOpportunityQuery, sortOpportunities, toSearchParams } from './opportunityQuery';
import type { Opportunity } from '../types';

const parse = (search: string) => parseOpportunityQuery(new URLSearchParams(search));

describe('the hub query in the URL (product §13.4)', () => {
  it('reads every filter, and round-trips in a stable order', () => {
    const query = parse('?q=jazz&type=event,jam&genre=jazz&location=Brooklyn&format=online&from=2027-01-01&to=2027-01-31&past=1&sort=deadline');
    expect(query).toEqual({
      q: 'jazz',
      types: ['event', 'jam'],
      genre: 'jazz',
      location: 'Brooklyn',
      format: 'online',
      from: '2027-01-01',
      to: '2027-01-31',
      past: true,
      sort: 'deadline',
    });
    expect(toSearchParams(query).toString()).toBe('q=jazz&type=event%2Cjam&genre=jazz&location=Brooklyn&format=online&from=2027-01-01&to=2027-01-31&past=1&sort=deadline');
  });

  it('ignores unknown or malformed values and leaves out defaults', () => {
    expect(parse('?type=party,gig,gig&format=moon&from=yesterday&sort=soonest&past=yes&q=%20%20')).toEqual({ types: ['gig'] });
    expect(toSearchParams({ sort: 'soonest' }).toString()).toBe('');
  });

  it('makes one removable chip per filter, and clears filters but keeps the search and sort', () => {
    const query = parse('?q=blues&type=jam,show&format=in_person&past=1&sort=newest');
    const chips = filterChips(query);
    expect(chips.map((chip) => chip.label)).toEqual(['Jam sessions', 'Shows', 'In person', 'Including past']);
    expect(chips[0]?.without.types).toEqual(['show']);
    expect(chips[2]?.without.format).toBeUndefined();
    expect(clearFilters(query)).toEqual({ q: 'blues', sort: 'newest' });
  });

  it('writes date chips as days, with the year only when it isn’t this year', () => {
    const year = new Date().getUTCFullYear();
    const labels = filterChips(parse(`?from=${String(year)}-03-07&to=${String(year + 1)}-01-09`)).map((chip) => chip.label);
    expect(labels).toEqual([
      expect.stringMatching(/^From \w{3}, Mar 7$/),
      expect.stringMatching(new RegExp(`^Until \\w{3}, Jan 9, ${String(year + 1)}$`)),
    ]);
  });
});

describe('sortOpportunities', () => {
  const make = (id: string, fields: Partial<Opportunity>) => ({ id, createdAt: '2026-12-01T00:00:00.000Z', ...fields }) as Opportunity;
  const list = [
    make('undated', { createdAt: '2026-12-05T00:00:00.000Z' }),
    make('later', { startsAt: '2027-02-01T00:00:00.000Z', deadline: '2027-01-02T00:00:00.000Z' }),
    make('sooner', { startsAt: '2027-01-10T00:00:00.000Z', createdAt: '2026-11-01T00:00:00.000Z' }),
  ];

  it('soonest: undated last; newest: by creation; deadline: none last', () => {
    expect(sortOpportunities(list, 'soonest').map((o) => o.id)).toEqual(['sooner', 'later', 'undated']);
    expect(sortOpportunities(list, 'newest').map((o) => o.id)).toEqual(['undated', 'later', 'sooner']);
    expect(sortOpportunities(list, 'deadline').map((o) => o.id)).toEqual(['later', 'sooner', 'undated']);
  });
});
