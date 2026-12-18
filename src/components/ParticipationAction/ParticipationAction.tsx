import { useEffect, useRef, useState } from 'react';
import type { ReactNode, SyntheticEvent } from 'react';
import type { OpportunityWithDetails, Participation, ParticipationStatus } from '../../types';
import { actionLabels, participationKindFor, responseClosedReason, statusAfterMyChange } from '../../utils/opportunity';
import buttons from '../Button/Button.module.css';
import { Dialog } from '../Dialog';
import { Icon } from '../Icon';
import styles from './ParticipationAction.module.css';

export const RESPONSE_ERROR_MESSAGE = 'Couldn’t save your response. Try again.';
const MESSAGE_MAX = 500;
const ERROR_VISIBLE_MS = 4000;

export interface ParticipationActionProps {
  opportunity: OpportunityWithDetails;
  now: Date;
  /** Applies, registers or RSVPs; resolves with the saved participation. */
  onRespond: (message?: string) => Promise<Participation>;
  onWithdraw: () => Promise<Participation>;
  /** My status as shown, after each change (for the spots count next to it). */
  onStatusChange?: (status: ParticipationStatus | undefined) => void;
}

type Shown = ParticipationStatus | undefined;
const active = (status: Shown): boolean => status === 'pending' || status === 'confirmed' || status === 'waitlisted';

/** A rule's own message ("It’s full"), or the general one for a failed save. */
const messageOf = (error: unknown): string =>
  error instanceof Error && error.name === 'OpportunityRuleError' ? error.message : RESPONSE_ERROR_MESSAGE;

/**
 * The opportunity's action (product §13.2): Apply, Apply to sub, Join the jam, Register or RSVP;
 * "Join the waitlist" while the waitlist is open. Once responded, my status ("Applied · Pending",
 * "Going", "Waitlisted") and a way to withdraw. Optimistic, like Like: it switches at once and
 * goes back, with a message, if the save fails. Applications ask for an optional message first.
 */
export function ParticipationAction({ opportunity, now, onRespond, onWithdraw, onStatusChange }: ParticipationActionProps) {
  const labels = actionLabels(opportunity);
  const kind = participationKindFor(opportunity);
  const [status, setStatus] = useState<Shown>(opportunity.myParticipation?.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState('');
  const respondRef = useRef<HTMLButtonElement>(null);
  const withdrawRef = useRef<HTMLButtonElement>(null);
  /** The state text, when no button replaces the one pressed (e.g. it's closed now). */
  const stateRef = useRef<HTMLParagraphElement>(null);
  const focusNext = useRef<'respond' | 'withdraw' | undefined>(undefined);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => {
      setError('');
    }, ERROR_VISIBLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [error]);

  // The button that replaces the one pressed takes focus, so it isn't lost.
  useEffect(() => {
    const target = focusNext.current === 'withdraw' ? withdrawRef.current : focusNext.current === 'respond' ? respondRef.current : null;
    if (focusNext.current) (target ?? stateRef.current)?.focus();
    focusNext.current = undefined;
  }, [status]);

  const show = (next: Shown) => {
    setStatus(next);
    onStatusChange?.(next);
  };

  const run = (optimistic: Shown, save: () => Promise<Participation>, focus: 'respond' | 'withdraw') => {
    const previous = status;
    setBusy(true);
    setError('');
    focusNext.current = focus;
    show(optimistic);
    save().then(
      (saved) => {
        setBusy(false);
        show(saved.status);
      },
      (reason: unknown) => {
        setBusy(false);
        focusNext.current = focus === 'respond' ? 'withdraw' : 'respond';
        show(previous);
        setError(messageOf(reason));
      },
    );
  };

  // Withdrawing my own confirmed spot may have reopened it (before the next load says so).
  const current = { ...opportunity, status: statusAfterMyChange(opportunity, opportunity.myParticipation?.status, status) };
  const expected: Shown =
    kind === 'application' ? (current.status === 'waitlist' ? 'waitlisted' : 'pending') : current.status === 'waitlist' ? 'waitlisted' : 'confirmed';
  const respond = (text?: string) => {
    run(expected, () => onRespond(text), 'withdraw');
  };

  const sendApplication = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApplying(false);
    respond(message.trim() || undefined);
    setMessage('');
  };

  // One live region, always mounted in the same place, so a rollback's message is announced.
  const wrap = (content: ReactNode, dialog?: ReactNode) => (
    <div className={styles.wrapper}>
      {content}
      <span className={styles.message} role="status">
        {error}
      </span>
      {dialog}
    </div>
  );

  // Cancelled is final: nothing to respond to or withdraw from (My Calendar offers "Remove").
  if (opportunity.status === 'cancelled') {
    return <p className={styles.state}>Cancelled</p>;
  }

  if (status === 'declined') {
    return <p className={styles.state}>{labels.byStatus.declined}</p>;
  }

  if (active(status)) {
    const label = status === 'pending' ? labels.byStatus.pending : status === 'waitlisted' ? labels.byStatus.waitlisted : labels.byStatus.confirmed;
    return wrap(
      <>
        <span className={styles.state}>
          <Icon name="check" />
          {label}
        </span>
        <button
          ref={withdrawRef}
          type="button"
          className={buttons.secondary}
          aria-disabled={busy ? 'true' : undefined}
          onClick={() => {
            if (!busy) run('withdrawn', onWithdraw, 'respond');
          }}
        >
          {labels.withdraw}
        </button>
      </>,
    );
  }

  const closed = responseClosedReason(current, now);
  if (closed) {
    return wrap(
      <p ref={stateRef} tabIndex={-1} className={styles.state}>
        {closed}
      </p>,
    );
  }

  const respondLabel = current.status === 'waitlist' ? 'Join the waitlist' : labels.respond;
  return wrap(
    <button
      ref={respondRef}
      type="button"
      className={styles.respond}
      aria-disabled={busy ? 'true' : undefined}
      onClick={() => {
        if (busy) return;
        if (kind === 'application') setApplying(true);
        else respond();
      }}
    >
      {respondLabel}
    </button>,
    applying && (
        <Dialog
          title={`${respondLabel}: ${opportunity.title}`}
          onClose={() => {
            setApplying(false);
          }}
        >
          <form onSubmit={sendApplication} noValidate>
            <label className={styles.label} htmlFor={`apply-message-${opportunity.id}`}>
              Message to {opportunity.author.name} <span className={styles.optional}>(optional)</span>
            </label>
            <textarea
              id={`apply-message-${opportunity.id}`}
              className={styles.textarea}
              rows={5}
              maxLength={MESSAGE_MAX}
              value={message}
              aria-describedby={`apply-count-${opportunity.id}`}
              onChange={(event) => {
                setMessage(event.target.value);
              }}
            />
            <p id={`apply-count-${opportunity.id}`} className={styles.count}>
              {message.length} of {MESSAGE_MAX} characters
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={buttons.secondary}
                onClick={() => {
                  setApplying(false);
                }}
              >
                Cancel
              </button>
              <button type="submit" className={buttons.primary}>
                Send application
              </button>
            </div>
          </form>
        </Dialog>
    ),
  );
}
