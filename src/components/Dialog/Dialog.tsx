import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './Dialog.module.css';

export interface DialogProps {
  title: string;
  /** Escape, or the parent's own Cancel button. The parent unmounts the dialog. */
  onClose: () => void;
  children: ReactNode;
  /** A wider dialog, e.g. for the hub's filters. */
  wide?: boolean;
}

/**
 * A modal dialog: opens with showModal when mounted (focus moves into it, the page behind is inert)
 * and closes when unmounted. Escape calls onClose. Focus returns to what opened it, by the browser.
 */
export function Dialog({ title, onClose, children, wide = false }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={cx(styles.dialog, wide && styles.wide)}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
