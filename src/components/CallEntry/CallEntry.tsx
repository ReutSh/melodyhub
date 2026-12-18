import type { Call } from '../../types';
import { callEntryLabel } from '../../utils/messaging';
import buttons from '../../styles/buttons.module.css';
import { Icon } from '../Icon';
import ownStyles from './CallEntry.module.css';

export interface CallEntryProps {
  call: Call;
  /** Calls back with the same type; left out when calling isn't allowed. */
  onCallBack?: (type: Call['type']) => void;
  /** Why "Call back" is unavailable, shown on the button. */
  callBackDisabledReason?: string;
}

function formatClock(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

/** A centered row in the conversation: "Video call · 2:14", "Missed voice call", "Declined", with "Call back". */
export function CallEntry({ call, onCallBack, callBackDisabledReason }: CallEntryProps) {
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
      {(onCallBack ?? callBackDisabledReason) && (
        <button
          type="button"
        className={buttons.ghost}
        aria-disabled={callBackDisabledReason ? 'true' : undefined}
        title={callBackDisabledReason}
        aria-label={`Call back (${call.type === 'video' ? 'video' : 'voice'})${callBackDisabledReason ? `: ${callBackDisabledReason}` : ''}`}
        onClick={() => {
          if (!callBackDisabledReason) onCallBack?.(call.type);
        }}
      >
        Call back
        </button>
      )}
    </li>
  );
}
