import { useEffect, useState } from 'react';
import { getUnreadTotal, subscribeToInbox } from '../services/messaging';

/**
 * The Messages tab's count: unread messages in accepted conversations, plus one per pending request
 * (specs/product.md §12.1). Updated live from the inbox subscription. 0 until loaded.
 */
export function useUnreadTotal(): number {
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let ignore = false;
    const stop = subscribeToInbox((event) => {
      ignore = true; // a live value wins over a slower first load
      setTotal(event.unreadTotal);
    });
    void getUnreadTotal().then((value) => {
      if (!ignore) setTotal(value);
    });
    return () => {
      ignore = true;
      stop();
    };
  }, []);
  return total;
}
