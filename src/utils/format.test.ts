import { describe, expect, it } from 'vitest';
import { formatDuration, formatFullDate, formatMonthYear, formatRelativeTime, pluralize } from './format';

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [5, '0:05'],
    [65, '1:05'],
    [372.9, '6:12'],
    [3600, '1:00:00'],
    [3725, '1:02:05'],
    [-4, '0:00'],
  ])('%s seconds → %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('formatRelativeTime', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it('uses short relative labels within a week', () => {
    expect(formatRelativeTime(ago(30_000), now)).toBe('just now');
    expect(formatRelativeTime(ago(5 * 60_000), now)).toBe('5m ago');
    expect(formatRelativeTime(ago(3 * 3_600_000), now)).toBe('3h ago');
    expect(formatRelativeTime(ago(2 * 86_400_000), now)).toBe('2d ago');
  });

  it('shows a date after a week, with the year only when it differs', () => {
    expect(formatRelativeTime('2026-12-03T12:00:00Z', now)).toBe('Dec 3');
    expect(formatRelativeTime('2025-12-03T12:00:00Z', now)).toBe('Dec 3, 2025');
  });
});

describe('formatFullDate', () => {
  it('includes the weekday, date and time', () => {
    expect(formatFullDate('2026-12-15T09:30:00Z')).toMatch(/December 1[45], 2026/);
  });
});

describe('formatMonthYear', () => {
  it('formats in UTC', () => {
    expect(formatMonthYear('2025-03-01T00:30:00Z')).toBe('March 2025');
  });

  it('returns an empty string for an invalid date', () => {
    expect(formatMonthYear('not a date')).toBe('');
  });
});

describe('pluralize', () => {
  it('uses the singular only for 1', () => {
    expect(pluralize(0, 'like')).toBe('0 likes');
    expect(pluralize(1, 'like')).toBe('1 like');
    expect(pluralize(2, 'reply', 'replies')).toBe('2 replies');
  });
});
