import { useEffect, useId, useRef, useState } from 'react';
import type { SyntheticEvent } from 'react';
import buttons from '../../styles/buttons.module.css';
import type { ReportReason } from '../../types';
import styles from './ReportDialog.module.css';

const REPORT_REASONS: readonly { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'other', label: 'Something else' },
];

export interface ReportDialogProps {
  /** What is reported, e.g. "Kofi Mensah" or "this message". */
  targetLabel: string;
  onSubmit: (reason: ReportReason, note: string) => Promise<void>;
  onClose: () => void;
  /** Reporting a user also offers to block them (specs/product.md §12.3). Left out when already blocked. */
  onBlock?: () => Promise<void>;
}

type Phase = 'form' | 'sending' | 'done' | 'blocked';

/** A modal dialog to report a user or a message, with a reason and an optional note. */
export function ReportDialog({ targetLabel, onSubmit, onClose, onBlock }: ReportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const doneRef = useRef<HTMLParagraphElement>(null);
  const [reason, setReason] = useState<ReportReason>();
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState<string>();
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    if (phase === 'done' || phase === 'blocked') doneRef.current?.focus();
  }, [phase]);

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason) {
      setError('Choose a reason.');
      return;
    }
    setPhase('sending');
    setError(undefined);
    try {
      await onSubmit(reason, note);
      setPhase('done');
    } catch {
      setPhase('form');
      setError('The report couldn’t be sent. Please try again.');
    }
  };

  const handleBlock = async () => {
    if (!onBlock) return;
    try {
      await onBlock();
      setPhase('blocked');
    } catch {
      setError('Couldn’t block. Please try again.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        Report {targetLabel}
      </h2>
      {phase === 'done' || phase === 'blocked' ? (
        <div className={styles.done}>
          <p ref={doneRef} tabIndex={-1} role="status" className={styles.thanks}>
            {phase === 'blocked' ? `Thanks. We’ll review this report, and ${targetLabel} is blocked.` : 'Thanks. We’ll review this report.'}
          </p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            {phase === 'done' && onBlock && (
              <button type="button" className={buttons.danger} onClick={() => void handleBlock()}>
                Block {targetLabel}
              </button>
            )}
            <button type="button" className={buttons.secondary} onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} noValidate>
          <fieldset className={styles.fieldset} aria-describedby={error ? `${titleId}-error` : undefined}>
            <legend className={styles.legend}>Why are you reporting this?</legend>
            {REPORT_REASONS.map((option) => (
              <label key={option.value} className={styles.option}>
                <input
                  type="radio"
                  name="reason"
                  value={option.value}
                  checked={reason === option.value}
                  onChange={() => {
                    setReason(option.value);
                    setError(undefined);
                  }}
                />
                {option.label}
              </label>
            ))}
          </fieldset>
          <label className={styles.noteLabel}>
            Anything else we should know? (optional)
            <textarea className={styles.note} value={note} maxLength={500} rows={3} onChange={(event) => { setNote(event.target.value); }} />
          </label>
          {error && (
            <p id={`${titleId}-error`} className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button type="button" className={buttons.secondary} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={buttons.danger} disabled={phase === 'sending'}>
              {phase === 'sending' ? 'Sending…' : 'Send report'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
