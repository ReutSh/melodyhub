import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { CalendarView } from '../types';
import { isLocalDate } from '../utils/calendarGrid';
import { todayIn, viewerTimeZone } from '../utils/time';

const VIEWS: readonly CalendarView[] = ['month', 'week', 'agenda'];
const isView = (value: string | null): value is CalendarView => VIEWS.includes(value as CalendarView);

/**
 * The calendar's view and date in the URL (`?view=month&date=2027-01-15`, product §14), with the
 * other parameters kept. With no `view`, the default is read once: agenda below 768px, month from
 * there (specs/stage-1.md §14.6), unless the screen fixes one.
 */
export function useCalendarLocation(fixedDefault?: CalendarView) {
  const [params, setParams] = useSearchParams();
  const [timeZone] = useState(viewerTimeZone);
  const [today] = useState(() => todayIn(timeZone));
  const [defaultView] = useState<CalendarView>(() => {
    if (fixedDefault) return fixedDefault;
    return typeof window.matchMedia === 'function' && !window.matchMedia('(min-width: 768px)').matches ? 'agenda' : 'month';
  });
  const viewParam = params.get('view');
  const dateParam = params.get('date');
  const view = isView(viewParam) ? viewParam : defaultView;
  const date = isLocalDate(dateParam) ? dateParam : today;

  // Two changes in one tick ("+2 more" sets the date and the view) must both land: each starts from
  // the last one, not from the URL that hasn't updated yet.
  const latest = useRef(params);
  useLayoutEffect(() => {
    latest.current = params;
  }, [params]);
  const update = useCallback(
    (changes: Record<string, string | undefined>, { push = false } = {}) => {
      const next = new URLSearchParams(latest.current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined) next.delete(key);
        else next.set(key, value);
      }
      latest.current = next;
      setParams(next, { replace: !push });
    },
    [setParams],
  );

  return { params, view, date, today, timeZone, update };
}
