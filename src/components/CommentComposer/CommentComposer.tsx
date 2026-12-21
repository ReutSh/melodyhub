import { useId, useState } from 'react';
import type { KeyboardEvent, Ref, SyntheticEvent } from 'react';
import buttons from '../Button/Button.module.css';
import { COMMENT_MAX } from '../../utils/comments';
import { cx } from '../../utils/cx';
import styles from './CommentComposer.module.css';

export interface CommentComposerProps {
  /** Saves the text; rejects with the message to show. */
  onSubmit: (text: string) => Promise<void>;
  /** The field's accessible name, e.g. "Write a comment" or "Edit your comment". */
  label: string;
  initialText?: string;
  submitLabel: string;
  /** Read after the button's word, e.g. " a comment on Kofi Mensah’s post". */
  submitHiddenSuffix?: string;
  busyLabel: string;
  /** Edit mode: a Cancel button (Escape too). */
  onCancel?: () => void;
  textareaRef?: Ref<HTMLTextAreaElement>;
}

/** Counter shows from here on, so it doesn't distract while typing a short comment. */
const COUNTER_FROM = COMMENT_MAX - 100;

/**
 * Writing or editing a comment: a text field, Post (or Save), and Cancel when editing. Ctrl or
 * Cmd + Enter submits; Enter makes a new line. While saving the text stays and the button says so;
 * on failure the text stays with the reason.
 */
export function CommentComposer({ onSubmit, label, initialText = '', submitLabel, submitHiddenSuffix, busyLabel, onCancel, textareaRef }: CommentComposerProps) {
  const id = useId();
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const trimmed = text.trim();
  const tooLong = trimmed.length > COMMENT_MAX;
  const empty = trimmed.length === 0;

  const submit = () => {
    if (busy) return;
    if (empty) {
      setError('Write something first');
      return;
    }
    if (tooLong) {
      setError(`Keep it to ${String(COMMENT_MAX)} characters or fewer`);
      return;
    }
    setBusy(true);
    setError('');
    onSubmit(trimmed).then(
      () => {
        setBusy(false);
        if (!onCancel) setText(''); // a new comment clears; an edit closes (the parent unmounts it)
      },
      (reason: unknown) => {
        setBusy(false);
        setError(reason instanceof Error && reason.message ? reason.message : 'Couldn’t save. Try again.');
      },
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape' && onCancel && !busy) {
      event.preventDefault();
      onCancel();
    }
  };

  return (
    <form
      className={styles.composer}
      aria-busy={busy || undefined}
      onSubmit={(event: SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <textarea
        id={id}
        ref={textareaRef}
        className={styles.field}
        rows={onCancel ? 3 : 1}
        placeholder={onCancel ? undefined : 'Write a comment…'}
        value={text}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help ${id}-error`}
        onChange={(event) => {
          setText(event.target.value);
          if (error) setError('');
        }}
        onKeyDown={onKeyDown}
      />
      <div className={styles.row}>
        <div className={styles.messages}>
          {/* Always in the page, so the error is announced when it appears. */}
          <p id={`${id}-error`} className={cx(styles.help, styles.error)} role="alert">
            {error}
          </p>
          <p id={`${id}-help`} className={styles.help}>
            {!error && trimmed.length >= COUNTER_FROM ? `${String(trimmed.length)} of ${String(COMMENT_MAX)} characters` : ''}
          </p>
        </div>
        <div className={styles.buttons}>
          {onCancel && (
            <button
              type="button"
              className={buttons.ghost}
              aria-disabled={busy || undefined}
              onClick={() => {
                // Not while saving: the comment would look editable again before the edit lands.
                if (!busy) onCancel();
              }}
            >
              Cancel
            </button>
          )}
          <button type="submit" className={buttons.primary} aria-disabled={busy || empty || undefined}>
            {busy ? busyLabel : submitLabel}
            {!busy && submitHiddenSuffix && <span className="visually-hidden">{submitHiddenSuffix}</span>}
          </button>
        </div>
      </div>
    </form>
  );
}
