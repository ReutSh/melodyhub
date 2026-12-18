import { useCallback, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import buttons from '../../components/Button/Button.module.css';
import { Dialog } from '../../components/Dialog';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { OpportunityCard } from '../../components/OpportunityCard';
import { OpportunityFilters } from '../../components/OpportunityFilters';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useScrollRestoreWhenReady } from '../../hooks/useScrollRestoreWhenReady';
import { listGenres, listOpportunities, opportunityActions } from '../../services';
import type { OpportunityQuery, OpportunitySort } from '../../types';
import { cx } from '../../utils/cx';
import { pluralize } from '../../utils/format';
import { clearFilters, DEFAULT_SORT, filterChips, parseOpportunityQuery, SORTS, toSearchParams } from '../../utils/opportunityQuery';
import styles from './OpportunitiesPage.module.css';

/**
 * /opportunities: the hub (specs/product.md §13.4, specs/stage-1.md §14.5). Search, filters and sort
 * live in the URL, so a filtered list can be shared, and Back, Forward and refresh restore it.
 * Filters sit beside the list from 768px; on phones a "Filters" button opens them in a dialog.
 */
export function OpportunitiesPage() {
  useDocumentTitle('Opportunities');
  const [params, setParams] = useSearchParams();
  const search = params.toString();
  const query = parseOpportunityQuery(params);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // The calendar keeps the filters (not "Show past" or the sort: it moves through dates instead).
  const calendarSearch = toSearchParams({ ...query, past: undefined, sort: undefined }).toString();

  // Each change is a history entry, so Back steps through the filters.
  const apply = useCallback(
    (next: OpportunityQuery) => {
      setParams(toSearchParams(next));
    },
    [setParams],
  );

  const load = useCallback(() => listOpportunities(parseOpportunityQuery(new URLSearchParams(search))), [search]);
  const results = useAsync(load);
  const genres = useAsync(listGenres);
  useScrollRestoreWhenReady(results.status === 'success');

  // The search field follows the URL (Back, Clear) and is applied on submit.
  const [text, setText] = useState(query.q ?? '');
  const [syncedQ, setSyncedQ] = useState(query.q);
  if (syncedQ !== query.q) {
    setSyncedQ(query.q);
    setText(query.q ?? '');
  }
  const submitSearch = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    apply({ ...query, q: text.trim() || undefined });
  };

  if (results.status === 'error') throw results.error;
  if (genres.status === 'error') throw genres.error;

  const chips = filterChips(query);
  const count = results.status === 'success' ? results.data.length : undefined;
  const filters = <OpportunityFilters query={query} genres={genres.data ?? []} onChange={apply} />;

  return (
    <BackLabelProvider label="Opportunities">
      <section className={styles.page} aria-labelledby="opportunities-title">
        <header className={styles.header}>
          <div>
            <h1 id="opportunities-title">Opportunities</h1>
            <p className={styles.subtitle}>Gigs, collaborations, jam sessions, subs and events.</p>
          </div>
          <nav className={styles.headerLinks} aria-label="Opportunities views">
            <Link to={`/opportunities/calendar${calendarSearch ? `?${calendarSearch}` : ''}`} className={buttons.secondary}>
              <Icon name="calendar" />
              Calendar
            </Link>
            <Link to="/me/calendar" className={buttons.secondary}>
              <Icon name="calendar" />
              My calendar
            </Link>
          </nav>
        </header>

        <form role="search" className={styles.search} onSubmit={submitSearch}>
          <label htmlFor="opportunity-search" className="visually-hidden">
            Search opportunities
          </label>
          <input
            id="opportunity-search"
            type="search"
            className={styles.searchInput}
            placeholder="Search titles, instruments, genres…"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <button type="submit" className={buttons.primary}>
            <Icon name="search" />
            Search
          </button>
        </form>

        <div className={styles.layout}>
          <section className={styles.sidebar} aria-label="Filters">
            {filters}
          </section>

          <div className={styles.main}>
            <div className={styles.toolbar}>
              <button
                type="button"
                className={cx(buttons.secondary, styles.filtersButton)}
                onClick={() => {
                  setFiltersOpen(true);
                }}
              >
                <Icon name="filter" />
                Filters{chips.length > 0 ? ` (${String(chips.length)})` : ''}
              </button>
              <p className={styles.count} role="status">
                {count === undefined ? '' : pluralize(count, 'opportunity', 'opportunities')}
              </p>
              <label className={styles.sort}>
                Sort
                <select
                  className={styles.sortSelect}
                  value={query.sort ?? DEFAULT_SORT}
                  onChange={(event) => {
                    apply({ ...query, sort: event.target.value as OpportunitySort });
                  }}
                >
                  {SORTS.map((sort) => (
                    <option key={sort.value} value={sort.value}>
                      {sort.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {chips.length > 0 && (
              <ul className={styles.chips} aria-label="Active filters">
                {chips.map((chip) => (
                  <li key={chip.key}>
                    <button
                      type="button"
                      className={styles.chip}
                      aria-label={`Remove filter: ${chip.label}`}
                      onClick={() => {
                        apply(chip.without);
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
                      apply(clearFilters(query));
                    }}
                  >
                    Clear all
                  </button>
                </li>
              </ul>
            )}

            {results.status === 'loading' ? (
              <Skeleton variant="post" count={3} label="Loading opportunities…" />
            ) : results.data.length === 0 ? (
              <div className={styles.empty}>
                <EmptyState title="No opportunities match these filters" message="Try fewer filters, or a different search." />
                {/* Filters first (the search stays, as with "Clear all"); with none left, the search. */}
                <button
                  type="button"
                  className={buttons.secondary}
                  onClick={() => {
                    apply(chips.length > 0 ? clearFilters(query) : { ...query, q: undefined });
                  }}
                >
                  {chips.length > 0 ? 'Clear filters' : 'Clear search'}
                </button>
              </div>
            ) : (
              <ol className={styles.list} role="list" aria-label="Opportunities">
                {results.data.map((opportunity) => (
                  <li key={opportunity.id}>
                    <OpportunityCard opportunity={opportunity} variant="compact" actions={opportunityActions} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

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
                  apply(clearFilters(query));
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
                {count === undefined ? 'Done' : `Show ${pluralize(count, 'result')}`}
              </button>
            </div>
          </Dialog>
        )}
      </section>
    </BackLabelProvider>
  );
}
