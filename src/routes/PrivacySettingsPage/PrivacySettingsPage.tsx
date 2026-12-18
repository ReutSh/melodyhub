import { useEffect, useId, useRef, useState } from 'react';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { BackLink } from '../../components/BackLink';
import { Avatar } from '../../components/Avatar';
import { Skeleton } from '../../components/Skeleton';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getBlockedUsers, getPrivacySettings, unblockUser, updatePrivacySettings } from '../../services/messaging';
import buttons from '../../components/Button/Button.module.css';
import type { PrivacyLevel, PrivacySettings, User } from '../../types';
import styles from './PrivacySettingsPage.module.css';

const LEVELS: readonly { value: PrivacyLevel; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'connections', label: 'Connections only' },
  { value: 'nobody', label: 'Nobody' },
];

const HINTS: Record<keyof PrivacySettings, Record<PrivacyLevel, string>> = {
  whoCanMessage: {
    everyone: 'People you’re not connected to land in Requests until you accept.',
    connections: 'Only your connections can start a conversation with you.',
    nobody: 'No one can start a new conversation with you. Conversations you started keep working.',
  },
  whoCanCall: {
    everyone: 'Anyone in an accepted conversation can call you.',
    connections: 'Only your connections can call you.',
    nobody: 'No one can call you, except in conversations you started.',
  },
};

/**
 * /settings/privacy, "Privacy & Sharing" (specs/product.md §12.3, specs/stage-1.md §14.3). Stage 1
 * has the "Messages and calls" section and the blocked users list. Each choice saves on change;
 * a failed save puts the previous choice back and says so.
 */
export function PrivacySettingsPage() {
  useDocumentTitle('Privacy & Sharing');
  const me = useCurrentUserId();
  const [settings, setSettings] = useState<PrivacySettings>();
  const [blocked, setBlocked] = useState<User[]>();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState<Error>();
  const blockedHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([getPrivacySettings(), getBlockedUsers()]).then(
      ([loaded, users]) => {
        if (ignore) return;
        setSettings(loaded);
        setBlocked(users);
      },
      (reason: unknown) => {
        if (!ignore) setLoadError(reason instanceof Error ? reason : new Error(String(reason)));
      },
    );
    return () => {
      ignore = true;
    };
  }, [me]);

  const change = async (key: keyof PrivacySettings, value: PrivacyLevel) => {
    const previous = settings?.[key];
    if (!previous) return;
    setSettings((current) => current && { ...current, [key]: value });
    setStatus('');
    setError('');
    try {
      const saved = await updatePrivacySettings({ [key]: value });
      // Only this setting: another change may be on its way.
      setSettings((current) => current && { ...current, [key]: saved[key] });
      setStatus('Saved');
    } catch {
      setSettings((current) => current && { ...current, [key]: previous });
      setError('Your change wasn’t saved. Please try again.');
    }
  };

  const unblock = async (user: User) => {
    setError('');
    try {
      await unblockUser(user.id);
      setBlocked((current) => current?.filter((u) => u.id !== user.id));
      setStatus(`${user.name} is unblocked`);
      // The row (and its button) is gone: keep focus in the section.
      blockedHeadingRef.current?.focus();
    } catch {
      setError(`Couldn’t unblock ${user.name}. Please try again.`);
    }
  };

  if (loadError) throw loadError;

  return (
    <BackLabelProvider label="Privacy & Sharing">
      <div className={styles.page}>
        <BackLink fallback={{ to: `/users/${me}`, label: 'your profile' }} />
        <h1 className={styles.title}>Privacy &amp; Sharing</h1>
        <p className={styles.status} role="status">
          {status}
        </p>
        <p className={styles.error} role="alert">
          {error}
        </p>

        <section className={styles.section} aria-labelledby="messages-calls">
          <h2 id="messages-calls" className={styles.heading}>
            Messages and calls
          </h2>
          {settings ? (
            <>
              <Choice legend="Who can message me" name="whoCanMessage" value={settings.whoCanMessage} onChange={(v) => void change('whoCanMessage', v)} />
              <Choice legend="Who can call me" name="whoCanCall" value={settings.whoCanCall} onChange={(v) => void change('whoCanCall', v)} />
            </>
          ) : (
            <Skeleton variant="profile" count={1} label="Loading your settings…" />
          )}
        </section>

        <section className={styles.section} aria-labelledby="blocked-users">
          <h2 id="blocked-users" ref={blockedHeadingRef} tabIndex={-1} className={styles.heading}>
            Blocked people
          </h2>
          {blocked?.length === 0 && <p className={styles.hint}>You haven’t blocked anyone.</p>}
          {blocked && blocked.length > 0 && (
            <ul className={styles.blocked}>
              {blocked.map((user) => (
                <li key={user.id} className={styles.blockedItem}>
                  <Avatar name={user.name} src={user.avatarUrl} size="sm" decorative />
                  <span className={styles.blockedName}>{user.name}</span>
                  <button type="button" className={buttons.secondary} onClick={() => void unblock(user)} aria-label={`Unblock ${user.name}`}>
                    Unblock
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </BackLabelProvider>
  );
}

function Choice({ legend, name, value, onChange }: { legend: string; name: keyof PrivacySettings; value: PrivacyLevel; onChange: (value: PrivacyLevel) => void }) {
  const hintId = useId();
  return (
    <fieldset className={styles.fieldset} aria-describedby={hintId}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.options}>
        {LEVELS.map((level) => (
          <label key={level.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={level.value}
              checked={value === level.value}
              onChange={() => {
                onChange(level.value);
              }}
            />
            {level.label}
          </label>
        ))}
      </div>
      <p id={hintId} className={styles.hint}>
        {HINTS[name][value]}
      </p>
    </fieldset>
  );
}
