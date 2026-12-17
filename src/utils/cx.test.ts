import { describe, expect, it } from 'vitest';
import { cx } from './cx';

describe('cx', () => {
  it('joins truthy class names and skips the rest', () => {
    expect(cx('a', undefined, false, 'b', null, '')).toBe('a b');
    expect(cx()).toBe('');
  });
});
