const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

/** Seconds → "m:ss" (or "h:mm:ss" for an hour or more), e.g. 102 → "1:42". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h > 0 ? `${String(h)}:${String(m).padStart(2, '0')}:${s}` : `${String(m)}:${s}`;
}

/**
 * Short relative time, e.g. "just now", "5m ago", "3h ago", "2d ago".
 * Older than a week: a date ("Dec 3", or "Dec 3, 2025" in another year).
 */
export function formatRelativeTime(iso: string, now: number): string {
  const then = Date.parse(iso);
  const diff = now - then;
  if (diff < MINUTE_MS) return 'just now';
  if (diff < HOUR_MS) return `${String(Math.floor(diff / MINUTE_MS))}m ago`;
  if (diff < DAY_MS) return `${String(Math.floor(diff / HOUR_MS))}h ago`;
  if (diff < WEEK_MS) return `${String(Math.floor(diff / DAY_MS))}d ago`;
  const sameYear = new Date(then).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(then);
}

/** Full date and time for tooltips, e.g. "Monday, December 15, 2026 at 9:30 AM". */
export function formatFullDate(iso: string): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'full', timeStyle: 'short' }).format(Date.parse(iso));
}

/** Month and year in UTC, e.g. "March 2025". An unparsable date gives an empty string. */
export function formatMonthYear(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(time);
}

/** "1 like" / "5 likes". */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${String(count)} ${count === 1 ? singular : plural}`;
}
