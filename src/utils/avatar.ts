/** Number of initials-avatar background colors (--avatar-bg-1 … --avatar-bg-4 in tokens.css). */
export const AVATAR_COLOR_COUNT = 4;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function firstGrapheme(word: string): string {
  for (const { segment } of segmenter.segment(word)) return segment;
  return '';
}

/**
 * Initials for an avatar: the first letter of the first and last words ("Lena Park" → "LP"),
 * one letter for a single word ("Björk" → "B"), and '' for an empty name.
 * Works by grapheme, so accented letters and emoji are never split.
 */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (first === undefined) return '';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  // A fixed locale, so initials don't depend on the visitor's language settings (e.g. Turkish dotted İ).
  return (firstGrapheme(first) + (last ? firstGrapheme(last) : '')).toLocaleUpperCase('en');
}

/** A stable color index (0 to AVATAR_COLOR_COUNT - 1) for a name, so a user always gets the same color. */
export function getAvatarColorIndex(name: string): number {
  let hash = 0;
  for (const char of name.trim()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return hash % AVATAR_COLOR_COUNT;
}
