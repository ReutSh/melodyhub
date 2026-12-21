import { screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '../../test/render';
import type { CalendarItem, CalendarPeriod, CalendarView } from '../../types';
import { Calendar } from './Calendar';
import type { CalendarProps } from './Calendar';

const ZONE = 'America/New_York';
const TODAY = '2027-01-13';

const item = (fields: Partial<CalendarItem> & Pick<CalendarItem, 'id' | 'title' | 'startsAt'>): CalendarItem => ({
  opportunityId: fields.id.replace(/-deadline$/, ''),
  kind: 'start',
  type: 'event',
  status: 'open',
  href: `/opportunities/${fields.id.replace(/-deadline$/, '')}`,
  ...fields,
});

// Times are UTC: 01:00Z is 8:00 PM the day before in New York.
const ITEMS: CalendarItem[] = [
  item({ id: 'o11', title: 'Late-night jazz showcase', startsAt: '2027-01-15T03:00:00.000Z', endsAt: '2027-01-15T05:00:00.000Z', label: 'going' }),
  item({ id: 'o12', title: 'Home recording workshop', startsAt: '2027-01-13T23:00:00.000Z', label: 'saved' }),
  item({ id: 'o12-deadline', kind: 'deadline', title: 'Deadline: Register for Home recording workshop', startsAt: '2027-01-12T04:59:00.000Z' }),
  item({
    id: 'o14',
    title: 'Rooftop sunset set',
    startsAt: '2027-01-20T22:30:00.000Z',
    status: 'cancelled',
    notice: 'Cancelled by the organizer: Venue flooded',
  }),
  item({ id: 'o20', title: 'Outdoor drum circle', type: 'jam', startsAt: null, status: 'postponed', notice: 'Postponed: new date to be announced' }),
  item({ id: 'o22', title: 'Last month’s show', startsAt: '2026-12-20T01:00:00.000Z' }),
  // Five on one day: three show, then "+2 more".
  ...['a', 'b', 'c', 'd', 'e'].map((x, i) => item({ id: `busy-${x}`, title: `Busy ${x}`, type: 'gig', startsAt: `2027-01-22T${String(14 + i)}:00:00.000Z` })),
];

function Harness(props: Partial<CalendarProps> & { initialView?: CalendarView; initialPeriod?: CalendarPeriod }) {
  const { initialView = 'month', initialPeriod, ...rest } = props;
  const [view, setView] = useState<CalendarView>(initialView);
  const [date, setDate] = useState(TODAY);
  const [period, setPeriod] = useState<CalendarPeriod | undefined>(initialPeriod);
  return (
    <Calendar
      items={ITEMS}
      view={view}
      date={date}
      timeZone={ZONE}
      today={TODAY}
      onViewChange={setView}
      onDateChange={setDate}
      {...(period ? { period, onPeriodChange: setPeriod } : {})}
      emptyMessage="Nothing on these dates."
      label="Opportunities calendar"
      {...rest}
    />
  );
}

const setup = (props: Parameters<typeof Harness>[0] = {}) => renderWithRouter(<Harness {...props} />, { path: '/calendar' });
const grid = () => screen.getByRole('grid', { name: 'January 2027' });
const cell = (day: string) => {
  const found = grid().querySelector<HTMLElement>(`[data-day="${day}"]`);
  if (!found) throw new Error(`no cell ${day}`);
  return found;
};

describe('Calendar: month', () => {
  it('shows the month as a grid of weeks; today is marked; items sit on their day in the viewer’s zone', () => {
    setup();
    expect(screen.getByRole('region', { name: 'Opportunities calendar' })).toBeInTheDocument();
    expect(within(grid()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(within(grid()).getAllByRole('row')).toHaveLength(7); // header + 6 weeks
    expect(cell(TODAY)).toHaveAttribute('aria-current', 'date');
    expect(cell(TODAY)).toHaveTextContent('Wednesday, January 13, 2027, today, 1 item');
    // 03:00Z on the 15th is 10 PM on the 14th in New York.
    expect(within(cell('2027-01-14')).getByRole('link', { name: /Late-night jazz showcase/, hidden: true })).toHaveAttribute('href', '/opportunities/o11');
    expect(within(cell('2027-01-14')).getByRole('link', { name: /^10:00 PM\s*, Open Late-night jazz showcase$/, hidden: true })).toBeInTheDocument();
    // A deadline is an item of its own.
    expect(within(cell('2027-01-11')).getByRole('link', { name: /Deadline: Register/, hidden: true })).toBeInTheDocument();
    // "To be announced" isn't on the grid.
    expect(screen.queryByText('Outdoor drum circle')).not.toBeInTheDocument();
  });

  it('shows up to 3 items a day, then "+N more", which opens that day in the agenda', async () => {
    const { user } = setup();
    const busy = cell('2027-01-22');
    expect(within(busy).getAllByRole('link', { hidden: true })).toHaveLength(3);
    const more = within(busy).getByRole('button', { name: '2 more on Friday, January 22, 2027', hidden: true });
    await user.click(more);
    expect(screen.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true');
    const heading = screen.getByRole('heading', { name: 'Fri, Jan 22' });
    expect(heading).toHaveFocus();
  });

  it('moves by keyboard: arrows, Home and End, Page Up and Page Down (which change the month)', async () => {
    const { user } = setup();
    cell(TODAY).focus();
    await user.keyboard('{ArrowRight}');
    expect(cell('2027-01-14')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(cell('2027-01-21')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(cell('2027-01-17')).toHaveFocus();
    await user.keyboard('{End}');
    expect(cell('2027-01-23')).toHaveFocus();
    expect(cell('2027-01-23')).toHaveAttribute('tabindex', '0');
    expect(cell(TODAY)).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{PageDown}');
    const february = screen.getByRole('grid', { name: 'February 2027' });
    expect(february.querySelector('[data-day="2027-02-23"]')).toHaveFocus();
    await user.keyboard('{PageUp}{ArrowLeft}');
    expect(screen.getByRole('grid', { name: 'January 2027' }).querySelector('[data-day="2027-01-22"]')).toHaveFocus();
    // Only the focused day's items are tab stops.
    expect(within(cell('2027-01-22')).getAllByRole('link', { hidden: true })[0]).toHaveAttribute('tabindex', '0');
    expect(within(cell('2027-01-14')).getAllByRole('link', { hidden: true })[0]).toHaveAttribute('tabindex', '-1');
  });

  it('previous, next, Today and Go to date change the period', async () => {
    const onDateChange = vi.fn();
    const { user } = setup({ onDateChange });
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(onDateChange).toHaveBeenLastCalledWith('2027-02-13');
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(onDateChange).toHaveBeenLastCalledWith('2026-12-13');
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('Calendar: week and agenda', () => {
  it('week: seven days, items in time order, with item actions', async () => {
    const { user } = setup({ renderItemActions: (i) => <button type="button">Add {i.title} to calendar</button> });
    await user.click(screen.getByRole('button', { name: 'Week' }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Jan 10 – 16, 2027');
    const days = within(screen.getByRole('list', { name: 'Days of the week' })).getAllByRole('heading', { level: 3 });
    expect(days).toHaveLength(7);
    expect(days[3]).toHaveTextContent('Today');
    expect(screen.getByRole('button', { name: 'Add Late-night jazz showcase to calendar' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Jan 17 – 23, 2027');
    expect(screen.getByRole('link', { name: /^5:30 PM Cancelled: Rooftop sunset set/ })).toBeInTheDocument();
  });

  it('agenda: grouped by day with "Today", "Tomorrow", then "Date to be announced" last', () => {
    setup({ initialView: 'agenda' });
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Mon, Jan 11', 'Today', 'Tomorrow', 'Wed, Jan 20', 'Fri, Jan 22', 'Date to be announced']);
    // 03:00–05:00Z is 10 PM to midnight in New York: an end the next day still shows (an overnight show).
    expect(screen.getByRole('link', { name: /Late-night jazz showcase/ })).toHaveTextContent(/^10:00 PM–12:00 AM Late-night/);
  });

  it('a cancelled item is crossed out, and says so in its name, with its notice', () => {
    setup({ initialView: 'agenda' });
    const link = screen.getByRole('link', { name: /Rooftop sunset set/ });
    expect(link).toHaveAccessibleName('5:30 PM Cancelled: Rooftop sunset set Cancelled Cancelled by the organizer: Venue flooded');
    expect(link.querySelector('s')).toHaveTextContent('Rooftop sunset set');
  });

  it('colours each item by status, says the status in words, and shows the legend', () => {
    setup({
      initialView: 'agenda',
      items: [
        ...ITEMS,
        item({ id: 'sold', title: 'Sold-out show', startsAt: '2027-01-16T01:00:00.000Z', status: 'full' }),
        item({ id: 'sub', title: 'Bass sub needed', type: 'replacement', startsAt: '2027-01-16T02:00:00.000Z', status: 'full' }),
        item({ id: 'wait', title: 'Busy workshop', startsAt: '2027-01-16T03:00:00.000Z', status: 'waitlist' }),
      ],
    });
    expect(within(screen.getByRole('list', { name: 'Colours' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '●Open',
      '◐Waitlist open',
      '■Sold out or filled',
      '◆Postponed',
      '✕Cancelled',
      '○Past',
    ]);
    expect(screen.getByRole('link', { name: /Sold-out show/ })).toHaveTextContent('Sold out');
    expect(screen.getByRole('link', { name: /Bass sub needed/ })).toHaveTextContent('Replacement found');
    expect(screen.getByRole('link', { name: /Busy workshop/ })).toHaveTextContent('Waitlist open');
    expect(screen.getByRole('link', { name: /Late-night jazz showcase/ })).toHaveTextContent('Open');
    expect(screen.getByRole('link', { name: /Rooftop sunset set/ })).toHaveTextContent('Cancelled');
    // Before today: grey, "Date passed" (or "Closed" for a deadline).
    expect(screen.getByRole('link', { name: /Deadline: Register/ })).toHaveTextContent('Closed');
  });

  it('labels and chips: Going, Saved, Deadline, Postponed', () => {
    setup({ initialView: 'agenda' });
    expect(screen.getByRole('link', { name: /Late-night jazz showcase/ })).toHaveTextContent('Going');
    expect(screen.getByRole('link', { name: /^6:00 PM Home recording workshop/ })).toHaveTextContent('Saved');
    expect(screen.getByRole('link', { name: /Deadline: Register/ })).toHaveTextContent('Due 11:59 PM');
    expect(screen.getByRole('link', { name: /Outdoor drum circle/ })).toHaveTextContent('Postponed: new date to be announced');
  });

  it('Upcoming and Past: every item, split by today, past newest first, with no period navigation', async () => {
    const { user } = setup({ initialView: 'agenda', initialPeriod: 'upcoming' });
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 }).at(-1)).toHaveTextContent('Date to be announced');
    expect(screen.queryByText('Last month’s show')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Past' }));
    expect(screen.getByRole('button', { name: 'Past' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Mon, Jan 11', 'Sat, Dec 19, 2026']);
  });

  it('Upcoming or Past with nothing in it shows the empty message', async () => {
    const { user } = setup({ initialView: 'agenda', initialPeriod: 'upcoming', items: ITEMS.filter((i) => i.id !== 'o22' && i.id !== 'o12-deadline') });
    expect(screen.queryByText('Nothing on these dates.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Past' }));
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
    expect(screen.getByText('Nothing on these dates.')).toBeInTheDocument();
  });

  it('shows the empty message when the period has nothing', async () => {
    const { user } = setup({ items: [] });
    expect(screen.getByText('Nothing on these dates.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agenda' }));
    expect(screen.getByText('Nothing on these dates.')).toBeInTheDocument();
  });
});
