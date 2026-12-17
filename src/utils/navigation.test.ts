import { describe, expect, it } from 'vitest';
import { isPlainLeftClick, readFrom } from './navigation';

describe('readFrom', () => {
  it('reads a valid from-state', () => {
    expect(readFrom({ from: { pathname: '/users/u5', search: '?tab=media', label: 'Aiko Tanaka’s profile' } })).toEqual({
      pathname: '/users/u5',
      search: '?tab=media',
      label: 'Aiko Tanaka’s profile',
    });
  });

  it('defaults a missing search to an empty string', () => {
    expect(readFrom({ from: { pathname: '/feed', label: 'the feed' } })).toEqual({ pathname: '/feed', search: '', label: 'the feed' });
  });

  it.each([
    ['no state', null],
    ['a string', 'from'],
    ['no from', { other: 1 }],
    ['from is not an object', { from: '/feed' }],
    ['no pathname', { from: { label: 'the feed' } }],
    ['a relative pathname', { from: { pathname: 'feed', label: 'the feed' } }],
    ['a protocol-relative pathname (another site)', { from: { pathname: '//evil.example', label: 'x' } }],
    ['a search that turns the URL protocol-relative', { from: { pathname: '/', search: '/evil.example', label: 'x' } }],
    ['a search that is not a query string', { from: { pathname: '/feed', search: '#top', label: 'x' } }],
    ['a backslash path some browsers treat as protocol-relative', { from: { pathname: '/\\evil.example', label: 'x' } }],
    ['a non-string search', { from: { pathname: '/feed', search: 1, label: 'x' } }],
    ['no label', { from: { pathname: '/feed' } }],
    ['a blank label', { from: { pathname: '/feed', label: '  ' } }],
  ])('ignores %s', (_, state) => {
    expect(readFrom(state)).toBeUndefined();
  });
});

describe('isPlainLeftClick', () => {
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };

  it('is true for a plain left click', () => {
    expect(isPlainLeftClick(click)).toBe(true);
  });

  it.each([
    ['middle click', { button: 1 }],
    ['Cmd', { metaKey: true }],
    ['Ctrl', { ctrlKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['already handled', { defaultPrevented: true }],
  ])('is false for %s', (_, change) => {
    expect(isPlainLeftClick({ ...click, ...change })).toBe(false);
  });
});
