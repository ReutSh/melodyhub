import { firstName } from '../../utils/messaging';
import styles from './TypingIndicator.module.css';

export interface TypingIndicatorProps {
  name: string;
}

/** "Kofi is typing…" with three animated dots (still with reduced motion). */
export function TypingIndicator({ name }: TypingIndicatorProps) {
  return (
    <p className={styles.typing}>
      <span className={styles.dots} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      {firstName(name)} is typing…
    </p>
  );
}
