/** A tiny keyed event emitter: the Stage 1 stand-in for realtime channels (Stage 2: Supabase Realtime). */
export interface Emitter<E> {
  on(key: string, listener: (event: E) => void): () => void;
  emit(key: string, event: E): void;
}

export function createEmitter<E>(): Emitter<E> {
  const listeners = new Map<string, Set<(event: E) => void>>();
  return {
    on(key, listener) {
      const set = listeners.get(key) ?? new Set();
      set.add(listener);
      listeners.set(key, set);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(key);
      };
    },
    emit(key, event) {
      // A copy, so a listener that unsubscribes while handling doesn't skip the next one.
      [...(listeners.get(key) ?? [])].forEach((listener) => {
        listener(event);
      });
    },
  };
}
