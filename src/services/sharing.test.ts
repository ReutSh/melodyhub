import { describe, expect, it } from 'vitest';
import { canShare } from './sharing';

describe('canShare (specs/product.md §8)', () => {
  it.each([
    ['allow', true, true],
    ['allow', false, true],
    ['deny', true, false],
    ['deny', false, false],
    ['inherit', true, true],
    ['inherit', false, false],
  ] as const)('override %s, author allows sharing: %s → %s', (sharingOverride, allowSharing, expected) => {
    expect(canShare({ sharingOverride }, { allowSharing })).toBe(expected);
  });
});
