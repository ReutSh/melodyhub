import type { Call } from '../../types';
import { callEntryLabel } from '../../utils/messaging';
import buttons from '../Button/Button.module.css';
import { Icon } from '../Icon';
import ownStyles from './CallEntry.module.css';

export interface CallEntryProps {
  call: Call;
  /**
   * Calls back with the same type. Left out when calling isn't allowed: the button is then hidden,
   * and the conversation header shows why.
   */
  onCallBack?: (type: Call['type']) => void;
}

function formatClock(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

/** A centered row in the conversation: "Video call · 2:14", "Missed voice call", "Declined", with "Call back". */
export function CallEntry({ call, onCallBack }: CallEntryProps) {
  const label = callEntryLabel(call);
  const missed = call.status === 'missed';
  return (
    <li className={ownStyles.entry}>
      <span className={missed ? ownStyles.missed : ownStyles.label}>
        <Icon name={call.type === 'video' ? 'video' : 'phone'} />
        {label}
      </span>
      <time className={ownStyles.time} dateTime={call.endedAt ?? call.createdAt}>
        {formatClock(call.endedAt ?? call.createdAt)}
      </time>
      {onCallBack && (
        <button
          type="button"
          className={buttons.ghost}
          aria-label={`Call back (${call.type === 'video' ? 'video' : 'voice'})`}
          onClick={() => {
            onCallBack(call.type);
          }}
        >
          Call back
        </button>
      )}
    </li>
  );
}
