import type { FromLocation } from '../types';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * Reads `from` out of router state. History state is untyped and outlives deploys,
 * so anything malformed is treated as "no context", and the caller falls back to the feed.
 */
export function readFrom(state: unknown): FromLocation | undefined {
  if (!isRecord(state) || !isRecord(state.from)) return undefined;
  const { pathname, search, label } = state.from;
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) return undefined;
  if (typeof label !== 'string' || label.trim() === '') return undefined;
  return { pathname, search: typeof search === 'string' ? search : '', label };
}

/** True for a plain left click; modified and middle clicks keep the browser's own link behavior. */
export function isPlainLeftClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented;
}
