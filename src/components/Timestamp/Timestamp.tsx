import { useState } from 'react';
import { formatFullDate, formatRelativeTime } from '../../utils/format';
import styles from './Timestamp.module.css';

export interface TimestampProps {
  /** ISO-8601 date-time. */
  iso: string;
}

/** Relative time ("3h ago") in a <time> element, with the full date as a tooltip. */
export function Timestamp({ iso }: TimestampProps) {
  // Read the clock once per mount, so re-renders stay stable.
  const [now] = useState(Date.now);
  return (
    <time className={styles.time} dateTime={iso} title={formatFullDate(iso)}>
      {formatRelativeTime(iso, now)}
    </time>
  );
}
