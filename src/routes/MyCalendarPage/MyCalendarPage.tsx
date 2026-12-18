import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import buttons from '../../components/Button/Button.module.css';
import { Calendar } from '../../components/Calendar';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Skeleton } from '../../components/Skeleton';
import { useAsync } from '../../hooks/useAsync';
import { useCalendarLocation } from '../../hooks/useCalendarLocation';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { exportIcs, getMyCalendarItems, removeFromMyCalendar } from '../../services';
import type { CalendarItem, CalendarLabel, CalendarPeriod } from '../../types';
import { CALENDAR_LABELS, isCalendarLabel, itemDay } from '../../utils/calendarItems';
import { downloadFile } from '../../utils/download';
import styles from './MyCalendarPage.module.css';


/**
 * /me/calendar, My Calendar (product §14): only what I applied to, registered or RSVPed for, or
 * saved, each with its label. Agenda (Upcoming / Past) by default; month and week too. Label chips
 * filter it, and "Export my calendar" downloads it as an .ics file.
 */
export function MyCalendarPage() {
  useDocumentTitle('My Calendar');
  const { params, view, date, today, timeZone, update } = useCalendarLocation('agenda');
  const labels = (params.get('label') ?? '').split(',').filter(isCalendarLabel);
  const labelKey = labels.join(',');
  const period: CalendarPeriod = params.get('period') === 'past' ? 'past' : 'upcoming';

  const loadKey = `${timeZone}|${labelKey}`;
  const load = useCallback(() => {
    const [zone = 'UTC', key = ''] = loadKey.split('|');
    return getMyCalendarItems({ labels: key.split(',').filter(isCalendarLabel) }, { viewerZone: zone });
  }, [loadKey]);
  const result = useAsync(load);
  // Removed items leave at once; the saved data agrees on the next visit.
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  // After Remove, focus goes to that day's heading, or the list's heading if the day is now empty.
  const focusDay = useRef<string>(undefined);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusDay.current === undefined) return;
    const day = focusDay.current;
    focusDay.current = undefined;
    const page = pageRef.current;
    const target =
      page?.querySelector<HTMLElement>(`[data-heading="${day}"]`) ??
      page?.querySelector<HTMLElement>('[data-heading="period"]') ??
      page?.querySelector<HTMLElement>('h1');
    target?.focus();
  }, [removed]);

  if (result.status === 'error') throw result.error;

  const toggleLabel = (label: CalendarLabel) => {
    const next = labels.includes(label) ? labels.filter((l) => l !== label) : [...labels, label];
    // In the chips' order, so the URL doesn't depend on the order of clicks.
    const ordered = CALENDAR_LABELS.map((l) => l.value).filter((l) => next.includes(l));
    update({ label: ordered.length ? ordered.join(',') : undefined }, { push: true });
  };

  const exportAll = () => {
    if (exporting) return;
    setExporting(true);
    setError('');
    exportIcs('mine', { baseUrl: window.location.origin }).then(
      (file) => {
        downloadFile(file.filename, file.content, 'text/calendar;charset=utf-8');
        setExporting(false);
        setMessage(`Downloaded ${file.filename}`);
      },
      () => {
        setExporting(false);
        setError('Couldn’t export your calendar. Try again.');
      },
    );
  };

  const remove = (item: CalendarItem) => {
    setError('');
    setRemoved((current) => new Set(current).add(item.opportunityId));
    focusDay.current = itemDay(item, timeZone) ?? 'tba';
    setMessage(`Removed ${item.title} from My Calendar`);
    removeFromMyCalendar(item.opportunityId).catch(() => {
      setRemoved((current) => {
        const next = new Set(current);
        next.delete(item.opportunityId);
        return next;
      });
      setMessage('');
      setError(`Couldn’t remove ${item.title}. Try again.`);
    });
  };

  const items = result.data?.filter((item) => !removed.has(item.opportunityId));
  const nothingAtAll = items?.length === 0 && labels.length === 0;

  return (
    <BackLabelProvider label="My Calendar">
      {/* Not a section: the calendar inside is the "My Calendar" region. */}
      <div ref={pageRef} className={styles.page}>
        <header className={styles.header}>
          <div>
            <h1 tabIndex={-1}>My Calendar</h1>
            <p className={styles.subtitle}>What you applied to, registered or RSVPed for, and what you saved.</p>
          </div>
          <div className={styles.headerActions}>
            <Link to="/opportunities/calendar" className={buttons.secondary}>
              <Icon name="calendar" />
              Calendar
            </Link>
            <button type="button" className={buttons.primary} aria-disabled={exporting ? 'true' : undefined} onClick={exportAll}>
              <Icon name="download" />
              {exporting ? 'Exporting…' : 'Export my calendar'}
            </button>
          </div>
        </header>

        <div className={styles.live} role="status">
          {message}
        </div>
        <p className={styles.error} role="alert">
          {error}
        </p>

        <div className={styles.labels} role="group" aria-label="Show only">
          {CALENDAR_LABELS.map((label) => (
            <button
              key={label.value}
              type="button"
              className={styles.labelChip}
              aria-pressed={labels.includes(label.value)}
              onClick={() => {
                toggleLabel(label.value);
              }}
            >
              {labels.includes(label.value) && <Icon name="check" />}
              {label.name}
            </button>
          ))}
        </div>

        {items === undefined ? (
          <Skeleton variant="post" count={2} label="Loading your calendar…" />
        ) : nothingAtAll ? (
          <div className={styles.empty}>
            <EmptyState title="Nothing here yet" message="Save or join an opportunity to see it here." />
            <Link to="/opportunities" className={buttons.primary}>
              Find opportunities
            </Link>
          </div>
        ) : (
          <Calendar
            items={items}
            view={view}
            date={date}
            timeZone={timeZone}
            today={today}
            onViewChange={(next) => {
              update({ view: next === 'agenda' ? undefined : next });
            }}
            onDateChange={(next) => {
              update({ date: next === today ? undefined : next });
            }}
            {...(view === 'agenda'
              ? {
                  period,
                  onPeriodChange: (next: CalendarPeriod) => {
                    update({ period: next === 'upcoming' ? undefined : next });
                  },
                }
              : {})}
            renderItemActions={(item) =>
              item.status === 'cancelled' && item.kind === 'start' ? (
                <button
                  type="button"
                  className={buttons.secondary}
                  aria-label={`Remove ${item.title} from My Calendar`}
                  onClick={() => {
                    remove(item);
                  }}
                >
                  Remove from My Calendar
                </button>
              ) : null
            }
            emptyMessage={emptyMessage(labels.length > 0, view === 'agenda' ? period : undefined)}
            label="My Calendar"
          />
        )}
      </div>
    </BackLabelProvider>
  );
}

function emptyMessage(filtered: boolean, period: CalendarPeriod | undefined): string {
  if (period === 'past') return filtered ? 'Nothing in the past with these labels.' : 'Nothing in the past yet.';
  if (period === 'upcoming') return filtered ? 'Nothing coming up with these labels.' : 'Nothing coming up. Save or join an opportunity to see it here.';
  return filtered ? 'Nothing with these labels on these dates.' : 'Nothing on these dates.';
}
