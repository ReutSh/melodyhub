import { store } from './store';

/**
 * Whether two users are connected. Stage 1: read-only mock data (specs/product.md §7), where every
 * row is 'connected'; Stage 2 adds following and pending rows, and must check the status here.
 */
export function areConnected(a: string, b: string): boolean {
  return store.connections.some(
    (c) => ((c.followerId === a && c.followeeId === b) || (c.followerId === b && c.followeeId === a)),
  );
}
