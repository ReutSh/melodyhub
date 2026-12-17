import { useId, useRef, useState, useSyncExternalStore } from 'react';
import {
  DEFAULT_USER_ID,
  getCurrentUserId,
  getSeededAt,
  isStorageFull,
  listUsers,
  resetDemoData,
  setCurrentUserId,
  subscribeToSession,
  subscribeToStorageStatus,
} from '../../services';
import styles from './DemoTools.module.css';

/** The two demo personas (specs/stage-1.md §14.2); everyone else is under "Other users". */
const PERSONAS: readonly { id: string; role: string }[] = [
  { id: DEFAULT_USER_ID, role: 'musician' },
  { id: 'u11', role: 'organizer' },
];

const formatSeededAt = (iso: string): string =>
  new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/**
 * Demo tools (specs/stage-1.md §14.2): view the demo as another user, and reset its data.
 * Only in development, or builds with VITE_DEMO_TOOLS=true: App loads this file with a dynamic
 * import behind that check, so a normal production build doesn't contain it.
 * It lives outside the router, so it stays open while the screens re-mount as the new user.
 */
export default function DemoTools() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const switcherId = useId();
  const currentUserId = useSyncExternalStore(subscribeToSession, getCurrentUserId);
  const seededAt = useSyncExternalStore(subscribeToSession, getSeededAt);
  const storageFull = useSyncExternalStore(subscribeToStorageStatus, isStorageFull);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const users = listUsers();
  const personas = PERSONAS.flatMap(({ id, role }) => {
    const user = users.find((candidate) => candidate.id === id);
    return user ? [{ user, role }] : [];
  });
  const others = users.filter((user) => !PERSONAS.some((persona) => persona.id === user.id));

  const open = () => {
    setConfirmingReset(false);
    dialogRef.current?.showModal();
  };
  const close = () => {
    dialogRef.current?.close();
  };

  const switchUser = (userId: string) => {
    setCurrentUserId(userId);
    const name = users.find((user) => user.id === userId)?.name ?? userId;
    setAnnouncement(`Now viewing as ${name}`);
  };

  const reset = () => {
    resetDemoData();
    setConfirmingReset(false);
    setAnnouncement('Demo data reset');
  };

  return (
    <>
      <button type="button" className={styles.trigger} aria-haspopup="dialog" onClick={open}>
        Demo
      </button>
      {/* Announced outside the dialog too, so the message is heard after it closes. */}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={titleId}
        onClose={() => {
          setConfirmingReset(false);
        }}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            Demo tools
          </h2>
          <button type="button" className={styles.close} onClick={close}>
            Close
          </button>
        </div>
        <p className={styles.note}>For trying the demo. Not part of MelodyHub, and not in normal production builds.</p>

        <section className={styles.section}>
          <label htmlFor={switcherId} className={styles.label}>
            Viewing as
          </label>
          <select
            id={switcherId}
            className={styles.select}
            value={currentUserId}
            onChange={(event) => {
              switchUser(event.target.value);
            }}
          >
            <optgroup label="Demo personas">
              {personas.map(({ user, role }) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({role})
                </option>
              ))}
            </optgroup>
            <optgroup label="Other users…">
              {others.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </optgroup>
          </select>
        </section>

        <section className={styles.section} aria-labelledby={`${titleId}-call`}>
          <h3 id={`${titleId}-call`} className={styles.label}>
            Simulate incoming call
          </h3>
          <p className={styles.note}>Available once calls are added.</p>
        </section>

        <section className={styles.section} aria-labelledby={`${titleId}-data`}>
          <h3 id={`${titleId}-data`} className={styles.label}>
            Demo data
          </h3>
          <p className={styles.note}>Data generated on {formatSeededAt(seededAt)}.</p>
          {storageFull && (
            <p className={styles.warning} role="alert">
              Storage is full: new changes aren’t being saved. Reset to free space.
            </p>
          )}
          {confirmingReset ? (
            <div className={styles.confirm} role="group" aria-label="Confirm reset">
              <p className={styles.confirmText}>Throw away every change and start again from today, as Lena?</p>
              <div className={styles.actions}>
                <button type="button" className={styles.danger} onClick={reset}>
                  Reset demo data
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => {
                    setConfirmingReset(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                setConfirmingReset(true);
              }}
            >
              Reset demo data…
            </button>
          )}
        </section>
      </dialog>
    </>
  );
}
