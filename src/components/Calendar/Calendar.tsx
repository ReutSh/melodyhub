import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Link } from 'react-router';
import { useFromState } from '../../hooks/useFromState';
import type { CalendarItem, CalendarPeriod, CalendarView } from '../../types';
import {
  dayHeading,
  endOfWeekDay,
  fullDayName,
  isLocalDate,
  monthWeeks,
  periodTitle,
  sameMonth,
  shiftDays,
  shiftMonths,
  shiftPeriod,
  startOfWeekDay,
  visibleDays,
  weekDays,
  WEEKDAY_NAMES,
} from '../../utils/calendarGrid';
import { groupByDay, itemDay, itemStatus, itemTime, labelName, STATUS_LEGEND, STATUS_SHAPES } from '../../utils/calendarItems';
import { cx } from '../../utils/cx';
import type { LocalDate } from '../../utils/time';
import { Icon, OPPORTUNITY_TYPE_ICONS } from '../Icon';
import styles from './Calendar.module.css';

export interface CalendarProps {
  items: CalendarItem[];
  view: CalendarView;
  /** 'YYYY-MM-DD' in the viewer's zone: the period shown. */
  date: string;
  /** The viewer's zone (passed in, so tests can fix it). */
  timeZone: string;
  today: string;
  onViewChange: (view: CalendarView) => void;
  onDateChange: (date: string) => void;
  /** Agenda only: My Calendar's Upcoming / Past. With it, the agenda lists every item, not one month. */
  period?: CalendarPeriod;
  onPeriodChange?: (period: CalendarPeriod) => void;
  /** Shown after an item in the week and agenda views, e.g. "Add to calendar". */
  renderItemActions?: (item: CalendarItem) => ReactNode;
  /** Shown when nothing is listed; empty for none (while the next period loads, say). */
  emptyMessage: string;
  /** The accessible name, e.g. "Opportunities calendar". */
  label: string;
}

const VIEWS: readonly { value: CalendarView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'agenda', label: 'Agenda' },
];

/** Items shown in a month cell before "+N more". */
const MONTH_CELL_MAX = 3;

/**
 * The reusable calendar (specs/stage-1.md §14.6; product §14): month, week and agenda views of the
 * items it's given. Props only: the screen fetches, keeps the view and date in the URL, and picks
 * the default view. Every item links to its opportunity.
 */
export function Calendar(props: CalendarProps) {
  const { items, view, date, timeZone, today, onViewChange, onDateChange, period, onPeriodChange, emptyMessage, label } = props;
  const titleId = useId();
  // "+N more" opens the agenda and puts focus on that day's heading.
  const [revealDay, setRevealDay] = useState<LocalDate>();
  const listing = view === 'agenda' && period !== undefined;
  const { first, last } = visibleDays(date, view);
  const visible = listing ? items : items.filter((item) => {
    const day = itemDay(item, timeZone);
    // "To be announced" ones are listed under the agenda, not on a grid.
    return day === null ? view === 'agenda' : day >= first && day <= last;
  });
  const unit = view === 'week' ? 'week' : 'month';

  const showDayInAgenda = (day: LocalDate) => {
    setRevealDay(day);
    onDateChange(day);
    onViewChange('agenda');
  };

  return (
    <section className={styles.calendar} aria-label={label}>
      <div className={styles.toolbar}>
        {!listing && (
          <div className={styles.navigation}>
            <button
              type="button"
              className={styles.iconButton}
              aria-label={`Previous ${unit}`}
              onClick={() => {
                onDateChange(shiftPeriod(date, view, -1));
              }}
            >
              <Icon name="chevronLeft" />
            </button>
            <button
              type="button"
              className={styles.todayButton}
              aria-disabled={date === today ? 'true' : undefined}
              onClick={() => {
                if (date !== today) onDateChange(today);
              }}
            >
              Today
            </button>
            <button
              type="button"
              className={styles.iconButton}
              aria-label={`Next ${unit}`}
              onClick={() => {
                onDateChange(shiftPeriod(date, view, 1));
              }}
            >
              <Icon name="chevronRight" />
            </button>
            <h2 id={titleId} className={styles.title} aria-live="polite">
              {periodTitle(date, view)}
            </h2>
            <DateJump date={date} onDateChange={onDateChange} />
          </div>
        )}
        <div className={styles.views} role="group" aria-label="View">
          {VIEWS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={styles.viewButton}
              aria-pressed={view === option.value}
              onClick={() => {
                if (view !== option.value) onViewChange(option.value);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <ul className={styles.legend} aria-label="Colours">
        {STATUS_LEGEND.map((entry) => (
          <li key={entry.key} className={cx(styles.legendItem, styles[`status-${entry.key}`])}>
            <span className={styles.swatch} aria-hidden="true">
              {STATUS_SHAPES[entry.key]}
            </span>
            {entry.name}
          </li>
        ))}
      </ul>

      {/* The list has no period title; its day headings still need a level above them. */}
      {listing && (
        <h2 className="visually-hidden" data-heading="period" tabIndex={-1}>
          {period === 'past' ? 'Past' : 'Upcoming'}
        </h2>
      )}
      {view === 'agenda' && period !== undefined && onPeriodChange && (
        <div className={styles.periods} role="group" aria-label="Show">
          {(['upcoming', 'past'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={styles.periodButton}
              aria-pressed={period === value}
              onClick={() => {
                if (period !== value) onPeriodChange(value);
              }}
            >
              {value === 'upcoming' ? 'Upcoming' : 'Past'}
            </button>
          ))}
        </div>
      )}

      {view === 'month' && (
        <MonthGrid {...props} items={visible} titleId={titleId} onShowDay={showDayInAgenda} />
      )}
      {view === 'week' && <WeekView {...props} items={visible} />}
      {view === 'agenda' && (
        <AgendaView
          {...props}
          items={visible}
          revealDay={revealDay}
          onRevealed={() => {
            setRevealDay(undefined);
          }}
        />
      )}
      {emptyMessage && (listing ? groupByDay(visible, timeZone, today, period).length === 0 : visible.length === 0) && (
        <p className={styles.empty}>{emptyMessage}</p>
      )}
    </section>
  );
}

/** "Go to date": applies on leaving the field or Enter, so typing a year doesn't jump around. */
function DateJump({ date, onDateChange }: { date: string; onDateChange: (date: string) => void }) {
  const id = useId();
  const [text, setText] = useState(date);
  const [synced, setSynced] = useState(date);
  if (synced !== date) {
    setSynced(date);
    setText(date);
  }
  const apply = () => {
    if (isLocalDate(text) && text !== date) onDateChange(text);
  };
  return (
    <span className={styles.jump}>
      <label htmlFor={id} className="visually-hidden">
        Go to date
      </label>
      <input
        id={id}
        type="date"
        className={styles.dateInput}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key === 'Enter') apply();
        }}
      />
    </span>
  );
}

interface ItemProps {
  item: CalendarItem;
  timeZone: string;
  today: LocalDate;
  compact?: boolean;
  tabIndex?: number;
}

/** One item: a link with its type icon, time, title, a status or label chip and its notice. */
function ItemLink({ item, timeZone, today, compact = false, tabIndex }: ItemProps) {
  // Its page's "Back" returns here.
  const fromState = useFromState();
  const cancelled = item.status === 'cancelled';
  // Coloured by status (the legend says which is which); the type is the icon.
  const status = itemStatus(item, timeZone, today);
  return (
    <Link
      to={item.href}
      state={fromState}
      tabIndex={tabIndex}
      className={cx(styles.item, styles[`status-${status.key}`], compact && styles.compactItem, cancelled && styles.cancelled)}
    >
      <Icon name={item.kind === 'deadline' ? 'clock' : OPPORTUNITY_TYPE_ICONS[item.type]} className={styles.itemIcon} />
      <span className={styles.itemBody}>
        <span className={styles.itemTime}>
          {/* Month cells: the status as a shape (from 768px) and in words in the name; the legend matches them. */}
          {compact && (
            <span className={styles.shape} aria-hidden="true">
              {STATUS_SHAPES[status.key]}{' '}
            </span>
          )}
          {itemTime(item, timeZone, compact)}
          {compact && !cancelled && <span className="visually-hidden">, {status.name}</span>}
        </span>{' '}
        {/* Crossed out, and said: "Cancelled" is in the name, not only in the styling. */}
        {cancelled && <span className="visually-hidden">Cancelled:</span>}
        {cancelled && ' '}
        <span className={styles.itemTitle}>{cancelled ? <s>{item.title}</s> : item.title}</span>
        {!compact && (
          <>
            {' '}
            <span className={styles.chips}>
              {item.label && <span className={cx(styles.chip, styles[`label-${item.label}`])}>{labelName(item.label)}</span>}
              {item.label && ' '}
              <span className={cx(styles.chip, styles.statusChip)}>{status.name}</span>
            </span>
          </>
        )}
        {!compact && item.notice && (
          <>
            {' '}
            <span className={styles.notice}>{item.notice}</span>
          </>
        )}
      </span>
    </Link>
  );
}

interface MonthGridProps extends CalendarProps {
  titleId: string;
  onShowDay: (day: LocalDate) => void;
}

/** The month: a grid of weeks. Arrows move between days, Home and End to the week's ends, Page Up and Down change the month. */
function MonthGrid({ items, date, today, timeZone, titleId, onDateChange, onShowDay }: MonthGridProps) {
  const weeks = monthWeeks(date);
  const [focused, setFocused] = useState(date);
  const [synced, setSynced] = useState(date);
  if (synced !== date) {
    setSynced(date);
    setFocused(date);
  }
  const moved = useRef(false);
  const gridRef = useRef<HTMLTableElement>(null);

  // After a key moves the focus. A day in another month exists only once the parent passes the new
  // date, so keep trying until its cell is there.
  useEffect(() => {
    if (!moved.current) return;
    const cell = gridRef.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`);
    if (!cell) return;
    moved.current = false;
    cell.focus();
  }, [focused, date]);

  const byDay = new Map<LocalDate, CalendarItem[]>();
  for (const item of items) {
    const day = itemDay(item, timeZone);
    if (day) byDay.set(day, [...(byDay.get(day) ?? []), item]);
  }

  const move = (day: LocalDate) => {
    moved.current = true;
    setFocused(day);
    if (!sameMonth(day, date)) onDateChange(day);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    // Only from a day cell: links inside keep their own keys.
    if (!(event.target instanceof HTMLElement) || event.target.dataset.day === undefined) return;
    const keys: Record<string, () => LocalDate> = {
      ArrowLeft: () => shiftDays(focused, -1),
      ArrowRight: () => shiftDays(focused, 1),
      ArrowUp: () => shiftDays(focused, -7),
      ArrowDown: () => shiftDays(focused, 7),
      Home: () => startOfWeekDay(focused),
      End: () => endOfWeekDay(focused),
      PageUp: () => shiftMonths(focused, -1),
      PageDown: () => shiftMonths(focused, 1),
    };
    const next = keys[event.key];
    if (!next) return;
    event.preventDefault();
    move(next());
  };

  return (
    <table ref={gridRef} role="grid" className={styles.month} aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <thead>
        <tr>
          {WEEKDAY_NAMES.map((name) => (
            <th key={name.long} scope="col" abbr={name.long}>
              {name.short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]}>
            {week.map((day) => {
              const dayItems = byDay.get(day) ?? [];
              const isFocused = day === focused;
              const extra = dayItems.length - MONTH_CELL_MAX;
              return (
                <td
                  key={day}
                  role="gridcell"
                  data-day={day}
                  tabIndex={isFocused ? 0 : -1}
                  aria-current={day === today ? 'date' : undefined}
                  className={cx(styles.cell, !sameMonth(day, date) && styles.outside, day === today && styles.today)}
                  onFocus={(event) => {
                    if (event.target === event.currentTarget && !isFocused) setFocused(day);
                  }}
                >
                  <span className={styles.dayNumber} aria-hidden="true">
                    {Number(day.slice(8))}
                  </span>
                  <span className="visually-hidden">
                    {fullDayName(day)}
                    {day === today ? ', today' : ''}
                    {dayItems.length > 0 ? `, ${String(dayItems.length)} ${dayItems.length === 1 ? 'item' : 'items'}` : ''}
                  </span>
                  {dayItems.length > 0 && (
                    <ul className={styles.cellItems}>
                      {dayItems.slice(0, MONTH_CELL_MAX).map((item) => (
                        <li key={item.id}>
                          <ItemLink item={item} timeZone={timeZone} today={today} compact tabIndex={isFocused ? 0 : -1} />
                        </li>
                      ))}
                      {extra > 0 && (
                        <li>
                          <button
                            type="button"
                            className={styles.more}
                            tabIndex={isFocused ? 0 : -1}
                            aria-label={`${String(extra)} more on ${fullDayName(day)}`}
                            onClick={() => {
                              onShowDay(day);
                            }}
                          >
                            +{extra} more
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The week: seven days, items in time order. No hour grid in Stage 1. */
function WeekView({ items, date, today, timeZone, renderItemActions }: CalendarProps) {
  return (
    <ol className={styles.week} aria-label="Days of the week">
      {weekDays(date).map((day) => {
        const dayItems = items.filter((item) => itemDay(item, timeZone) === day);
        return (
          <li key={day} className={cx(styles.weekDay, day === today && styles.today)} aria-current={day === today ? 'date' : undefined}>
            <h3 className={styles.dayHeading}>
              <span aria-hidden="true">{dayHeading(day, today)}</span>
              <span className="visually-hidden">{fullDayName(day)}</span>
            </h3>
            {dayItems.length > 0 ? (
              <ItemList items={dayItems} timeZone={timeZone} today={today} renderItemActions={renderItemActions} />
            ) : (
              <p className={styles.nothing}>Nothing</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

interface AgendaProps extends CalendarProps {
  revealDay: LocalDate | undefined;
  onRevealed: () => void;
}

/** The agenda: a list grouped by day ("Today", "Tomorrow", "Sat, Jan 9"), "Date to be announced" last. */
function AgendaView({ items, timeZone, today, period, renderItemActions, revealDay, onRevealed }: AgendaProps) {
  const groups = groupByDay(items, timeZone, today, period);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!revealDay) return;
    const heading = listRef.current?.querySelector<HTMLElement>(`[data-heading="${revealDay}"]`);
    if (!heading) return; // not listed yet: try again when it is
    heading.focus();
    onRevealed();
  }, [revealDay, onRevealed, groups.length]);

  return (
    <div ref={listRef} className={styles.agenda}>
      {groups.map((group) => (
        <section key={group.day ?? 'tba'} className={styles.agendaDay} aria-label={group.day ? fullDayName(group.day) : 'Date to be announced'}>
          <h3 className={styles.dayHeading} data-heading={group.day ?? 'tba'} tabIndex={-1}>
            {group.day ? dayHeading(group.day, today) : 'Date to be announced'}
          </h3>
          <ItemList items={group.items} timeZone={timeZone} today={today} renderItemActions={renderItemActions} />
        </section>
      ))}
    </div>
  );
}

function ItemList({
  items,
  timeZone,
  today,
  renderItemActions,
}: {
  items: CalendarItem[];
  timeZone: string;
  today: LocalDate;
  renderItemActions: CalendarProps['renderItemActions'];
}) {
  return (
    <ul className={styles.items}>
      {items.map((item) => {
        const actions = renderItemActions?.(item);
        return (
          <li key={item.id} className={styles.itemRow}>
            <ItemLink item={item} timeZone={timeZone} today={today} />
            {actions ? <div className={styles.itemActions}>{actions}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
