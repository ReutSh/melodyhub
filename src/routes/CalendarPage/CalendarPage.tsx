import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import buttons from '../../components/Button/Button.module.css';
import { Calendar } from '../../components/Calendar';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { OpportunityFilters } from '../../components/OpportunityFilters';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useCalendarLocation } from '../../hooks/useCalendarLocation';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getCalendarItems, listGenres } from '../../services';
import type { CalendarItem, OpportunityQuery } from '../../types';
import { daysToRange, visibleDays } from '../../utils/calendarGrid';
import { clearFilters, filterChips, parseOpportunityQuery, toSearchParams } from '../../utils/opportunityQuery';
import styles from './CalendarPage.module.css';

/** Hub filter parameters only (the calendar's own view and date are kept apart). */
const FILTER_KEYS = ['q', 'type', 'genre', 'location', 'format', 'from', 'to'] as const;

/**
 * /opportunities/calendar, the general calendar (product §14): every opportunity with a date, and
 * every deadline, with the hub's filters (in a dialog at every width, so the grid keeps the room).
 * View, date and filters live in the URL.
 */
export function CalendarPage() {
  useDocumentTitle('Calendar');
  const { params, view, date, today, timeZone, update } = useCalendarLocation();
  // The calendar shows past dates by moving back, so "Show past" and the sort don't apply here.
  const query: OpportunityQuery = { ...parseOpportunityQuery(params), past: undefined, sort: undefined };
  const queryKey = toSearchParams(query).toString();
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Filters are history entries, as in the hub; moving through dates replaces the entry.
  const applyFilters = (next: OpportunityQuery) => {
    const nextParams = toSearchParams({ ...next, past: undefined, sort: undefined });
    update(Object.fromEntries(FILTER_KEYS.map((key) => [key, nextParams.get(key) ?? undefined])), { push: true });
  };

  // One string per load, so a new period or filter loads again (and nothing else does).
  const { first, last } = visibleDays(date, view);
  const loadKey = [first, last, timeZone, queryKey].join('|');
  const load = useCallback(() => {
    const [from = '', to = '', zone = 'UTC', search = ''] = loadKey.split('|');
    return getCalendarItems(daysToRange(from, to, zone), parseOpportunityQuery(new URLSearchParams(search)), { viewerZone: zone });
  }, [loadKey]);
  const items = useAsync(load);
  // While the next period loads, the last one stays (marked busy), so the grid and its keyboard
  // focus aren't replaced by a skeleton on every Next or Page Down.
  const [lastItems, setLastItems] = useState<CalendarItem[]>();
  if (items.status === 'success' && items.data !== lastItems) setLastItems(items.data);
  const shown = items.status === 'success' ? items.data : lastItems;
  const genres = useAsync(listGenres);
  if (items.status === 'error') throw items.error;
  if (genres.status === 'error') throw genres.error;

  const chips = filterChips(query);
  const filters = <OpportunityFilters query={query} genres={genres.data ?? []} onChange={applyFilters} hidePast />;
  const listLink = `/opportunities${queryKey ? `?${queryKey}` : ''}`;

  return (
    <BackLabelProvider label="the calendar">
      <section className={styles.page} aria-labelledby="calendar-title">
        <header className={styles.header}>
          <div>
            <h1 id="calendar-title">Calendar</h1>
            <p className={styles.subtitle}>Every opportunity with a date, and every deadline.</p>
          </div>
          <nav className={styles.links} aria-label="Opportunities views">
            <Link to={listLink} className={buttons.secondary}>
              <Icon name="filter" />
              List
            </Link>
            <Link to="/me/calendar" className={buttons.secondary}>
              <Icon name="calendar" />
              My calendar
            </Link>
          </nav>
        </header>

        <div className={styles.filterRow}>
          <button
            type="button"
            className={buttons.secondary}
            onClick={() => {
              setFiltersOpen(true);
            }}
          >
            <Icon name="filter" />
            Filters{chips.length > 0 ? ` (${String(chips.length)})` : ''}
          </button>
          {chips.length > 0 && (
            <ul className={styles.chips} aria-label="Active filters">
              {chips.map((chip) => (
                <li key={chip.key}>
                  <button
                    type="button"
                    className={styles.chip}
                    aria-label={`Remove filter: ${chip.label}`}
                    onClick={() => {
                      applyFilters(chip.without);
                    }}
                  >
                    {chip.label}
                    <Icon name="close" />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className={styles.clearAll}
                  onClick={() => {
                    applyFilters(clearFilters(query));
                  }}
                >
                  Clear all
                </button>
              </li>
            </ul>
          )}
        </div>

        {shown === undefined ? (
          <Skeleton variant="post" count={2} label="Loading the calendar…" />
        ) : (
          <div className={styles.results} aria-busy={items.status === 'loading' ? 'true' : undefined}>
            <p className="visually-hidden" role="status">
              {items.status === 'loading' ? 'Loading…' : ''}
            </p>
            <Calendar
              items={shown}
              view={view}
              date={date}
              timeZone={timeZone}
              today={today}
              onViewChange={(next) => {
                update({ view: next });
              }}
              onDateChange={(next) => {
                update({ date: next === today ? undefined : next });
              }}
              emptyMessage={
                items.status === 'loading' ? '' : chips.length > 0 ? 'Nothing matches these filters on these dates.' : 'Nothing on these dates.'
              }
              label="Opportunities calendar"
            />
          </div>
        )}

        {filtersOpen && (
          <Dialog
            title="Filters"
            wide
            onClose={() => {
              setFiltersOpen(false);
            }}
          >
            {filters}
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.clearAll}
                onClick={() => {
                  applyFilters(clearFilters(query));
                }}
              >
                Clear all
              </button>
              <button
                type="button"
                className={buttons.primary}
                onClick={() => {
                  setFiltersOpen(false);
                }}
              >
                Done
              </button>
            </div>
          </Dialog>
        )}
      </section>
    </BackLabelProvider>
  );
}
