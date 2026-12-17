import { describe, expect, it } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { AVATAR_COLOR_COUNT, getAvatarColorIndex, getInitials } from './avatar';

describe('getInitials', () => {
  it.each([
    ['Lena Park', 'LP'],
    ['The Velvet Static', 'TS'],
    ['Maximiliana Konstantinopoulou-Vanderbilt', 'MK'],
    ['The Extraordinarily Long-Winded Midnight Brass & Strings Collective', 'TC'],
    ['Björk', 'B'],
    ['noa', 'N'],
    ['  extra   spaces  here ', 'EH'],
    ['élodie ünal', 'ÉÜ'],
    ['🎷 Sax Club', '🎷C'],
  ])('%s → %s', (name, initials) => {
    expect(getInitials(name)).toBe(initials);
  });

  it('returns an empty string for an empty or blank name', () => {
    expect(getInitials('')).toBe('');
    expect(getInitials('   ')).toBe('');
  });

  it('never splits a letter made of several code points', () => {
    // "e" + combining acute accent, and a family emoji joined with zero-width joiners.
    expect(getInitials('émile')).toBe('É');
    expect(getInitials('👨‍👩‍👧 Band')).toBe('👨‍👩‍👧B');
  });
});

describe('getAvatarColorIndex', () => {
  it('is stable for the same name and within range', () => {
    for (const name of ['Lena Park', 'Noa', '', 'The Velvet Static']) {
      const index = getAvatarColorIndex(name);
      expect(getAvatarColorIndex(name)).toBe(index);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(AVATAR_COLOR_COUNT);
    }
  });

  it('spreads names over every color', () => {
    const names = Array.from({ length: 40 }, (_, i) => `Musician ${String(i)}`);
    expect(new Set(names.map(getAvatarColorIndex)).size).toBe(AVATAR_COLOR_COUNT);
  });
});

describe('avatar colors in tokens.css', () => {
  const token = (name: string): string => {
    const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens);
    if (!match?.[1]) throw new Error(`missing token --${name}`);
    return match[1];
  };
  const luminance = (hex: string): number => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string): number => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (light + 0.05) / (dark + 0.05);
  };

  it(`defines ${String(AVATAR_COLOR_COUNT)} backgrounds, each at least 4.5:1 with the initials color`, () => {
    const text = token('color-on-brand');
    for (let i = 1; i <= AVATAR_COLOR_COUNT; i++) {
      expect(contrast(token(`avatar-bg-${String(i)}`), text), `--avatar-bg-${String(i)}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
