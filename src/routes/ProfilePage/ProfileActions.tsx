import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../../components/Icon';
import { ReportDialog } from '../../components/ReportDialog';
import { useCalls } from '../../hooks/callContext';
import { useFromState } from '../../hooks/useFromState';
import { blockUser, getContactPermissions, isBlockedByMe, openDirectConversation, reportUser, unblockUser } from '../../services/messaging';
import buttons from '../../styles/buttons.module.css';
import type { CallType, Permission, User } from '../../types';
import styles from './ProfilePage.module.css';

interface Contact {
  canMessage: Permission;
  canCall: Permission;
  blocked: boolean;
}

/**
 * The profile's actions (specs/stage-1.md §14.4). Someone else's profile: Message, Call (Voice or
 * Video) and a menu with Block and Report; unavailable ones stay visible with the reason. Your own:
 * a link to the privacy settings.
 */
export function ProfileActions({ user, isCurrentUser }: { user: User; isCurrentUser: boolean }) {
  const fromState = useFromState();
  if (isCurrentUser) {
    return (
      <div className={styles.actionsArea}>
        <div className={styles.actions}>
          <Link to="/settings/privacy" state={fromState} className={buttons.secondary}>
            <Icon name="lock" />
            Privacy settings
          </Link>
        </div>
      </div>
    );
  }
  return <OtherProfileActions user={user} />;
}

function OtherProfileActions({ user }: { user: User }) {
  const navigate = useNavigate();
  const fromState = useFromState();
  const { startCall, inCall } = useCalls();
  const [contact, setContact] = useState<Contact>();
  const [open, setOpen] = useState<'call' | 'more'>();
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);
  const callRef = useRef<HTMLButtonElement>(null);

  // Bumped after a block, an unblock or a report, to load what's allowed again.
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let ignore = false;
    void Promise.all([getContactPermissions(user.id), isBlockedByMe(user.id)]).then(([permissions, blocked]) => {
      if (!ignore) setContact({ ...permissions, blocked });
    });
    return () => {
      ignore = true;
    };
  }, [user.id, version]);

  // Escape closes an open menu and returns focus to its button.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(undefined);
      (open === 'call' ? callRef : moreRef).current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!contact) return <div className={styles.actionsArea} aria-busy="true" />;

  const act = async (action: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (error) {
      setNotice(error instanceof Error && error.name !== 'Error' ? error.message : failure);
    } finally {
      setBusy(false);
    }
  };

  const message = () =>
    act(async () => {
      const conversation = await openDirectConversation(user.id);
      await navigate(`/messages/${conversation.id}`, { state: fromState });
    }, 'Couldn’t open the conversation. Please try again.');

  // A call from a profile opens the conversation first, so the call entry lands where it's seen.
  const call = (type: CallType) =>
    act(async () => {
      setOpen(undefined);
      const conversation = await openDirectConversation(user.id);
      await navigate(`/messages/${conversation.id}`, { state: fromState });
      await startCall(conversation.id, type);
    }, 'The call couldn’t start. Please try again.');

  const callReason = !contact.canCall.allowed ? contact.canCall.reason : inCall ? 'You’re already in a call' : undefined;
  const messageReason = contact.canMessage.allowed ? undefined : contact.canMessage.reason;

  return (
    <div className={styles.actionsArea}>
      {contact.blocked && (
        <p className={styles.blockedNote}>
          You blocked {user.name} ·{' '}
          <button
            type="button"
            className={styles.inlineButton}
            onClick={() =>
              void act(async () => {
                await unblockUser(user.id);
                refresh();
              }, 'Couldn’t unblock. Please try again.')
            }
          >
            Unblock
          </button>
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={buttons.primary}
          aria-disabled={messageReason || busy ? 'true' : undefined}
          aria-describedby={messageReason ? 'profile-message-reason' : undefined}
          onClick={() => {
            if (!messageReason && !busy) void message();
          }}
        >
          <Icon name="comment" />
          Message
        </button>
        <div className={styles.menuWrap}>
          <button
            ref={callRef}
            type="button"
            className={buttons.secondary}
            aria-expanded={open === 'call'}
            aria-controls="profile-call-menu"
            aria-disabled={callReason ? 'true' : undefined}
            aria-describedby={callReason ? 'profile-call-reason' : undefined}
            onClick={() => {
              if (!callReason) setOpen(open === 'call' ? undefined : 'call');
            }}
          >
            <Icon name="phone" />
            Call
          </button>
          {open === 'call' && (
            <ul id="profile-call-menu" className={styles.menu}>
              <li>
                <button type="button" className={styles.menuItem} onClick={() => void call('voice')}>
                  <Icon name="phone" />
                  Voice call
                </button>
              </li>
              <li>
                <button type="button" className={styles.menuItem} onClick={() => void call('video')}>
                  <Icon name="video" />
                  Video call
                </button>
              </li>
            </ul>
          )}
        </div>
        <div className={styles.menuWrap}>
          <button
            ref={moreRef}
            type="button"
            className={buttons.icon}
            aria-label={`More options for ${user.name}`}
            aria-expanded={open === 'more'}
            aria-controls="profile-more-menu"
            onClick={() => {
              setOpen(open === 'more' ? undefined : 'more');
            }}
          >
            <Icon name="more" />
          </button>
          {open === 'more' && (
            <ul id="profile-more-menu" className={styles.menu}>
              <li>
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    setOpen(undefined);
                    void act(async () => {
                      await (contact.blocked ? unblockUser(user.id) : blockUser(user.id));
                      refresh();
                    }, 'That didn’t work. Please try again.');
                  }}
                >
                  <Icon name="block" />
                  {contact.blocked ? `Unblock ${user.name}` : `Block ${user.name}`}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    setOpen(undefined);
                    setReporting(true);
                  }}
                >
                  <Icon name="flag" />
                  Report {user.name}
                </button>
              </li>
            </ul>
          )}
        </div>
      </div>
      {messageReason && (
        <p id="profile-message-reason" className={styles.reason}>
          Message: {messageReason}
        </p>
      )}
      {callReason && callReason !== messageReason && (
        <p id="profile-call-reason" className={styles.reason}>
          Call: {callReason}
        </p>
      )}
      {callReason && callReason === messageReason && <span id="profile-call-reason" hidden>{callReason}</span>}
      {notice && (
        <p className={styles.reason} role="alert">
          {notice}
        </p>
      )}
      {reporting && (
        <ReportDialog
          targetLabel={user.name}
          onSubmit={(reason, note) => reportUser(user.id, reason, note)}
          onClose={() => {
            setReporting(false);
            refresh();
            moreRef.current?.focus();
          }}
          {...(contact.blocked ? {} : { onBlock: () => blockUser(user.id) })}
        />
      )}
    </div>
  );
}
