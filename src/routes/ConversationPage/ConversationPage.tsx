import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { BackLabelProvider } from '../../components/BackLabelProvider';
import { BackLink } from '../../components/BackLink';
import { CallEntry } from '../../components/CallEntry';
import { Icon } from '../../components/Icon';
import { MessageBubble } from '../../components/MessageBubble';
import type { MessageStatus } from '../../components/MessageBubble';
import { MessageComposer } from '../../components/MessageComposer';
import type { DemoMedia } from '../../components/MessageComposer';
import { ReportDialog } from '../../components/ReportDialog';
import { Skeleton } from '../../components/Skeleton';
import { TypingIndicator } from '../../components/TypingIndicator';
import { useCalls } from '../../hooks/callContext';
import { useCurrentUserId } from '../../hooks/useCurrentUserId';
import { useDismiss } from '../../hooks/useDismiss';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useFromState } from '../../hooks/useFromState';
import {
  acceptRequest,
  blockUser,
  deleteConversation,
  getConversation,
  getMessages,
  markConversationRead,
  MESSAGE_PAGE_SIZE,
  reportUser,
  getSamplePhotos,
  sampleVoiceMessage,
  sendMessage,
  setTyping,
  subscribeToConversation,
  unblockUser,
} from '../../services/messaging';
import buttons from '../../components/Button/Button.module.css';
import type { CallType, ConversationWithDetails, MessageDraft, MessageWithDetails } from '../../types';
import { cx } from '../../utils/cx';
import { NotFoundPage } from '../NotFoundPage';
import styles from './ConversationPage.module.css';

/** A message on its way: "Sending…", or "Not sent · Retry". Exists only on this screen. */
interface PendingMessage {
  localId: string;
  draft: MessageDraft;
  createdAt: string;
  status: 'sending' | 'failed';
}

/**
 * /messages/:conversationId (specs/product.md §12.1). Keyed by id, so nothing carries over between
 * conversations. Someone who isn't in the conversation gets Not Found.
 */
export function ConversationPage() {
  const { conversationId = '' } = useParams();
  return <ConversationScreen key={conversationId} conversationId={conversationId} />;
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getFullYear())}-${String(date.getMonth())}-${String(date.getDate())}`;
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dayKey(iso) === dayKey(today.toISOString())) return 'Today';
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

/** A pending draft shaped like a message, so it renders with MessageBubble. */
function draftAsMessage(pending: PendingMessage, conversationId: string, me: string) {
  const base = { id: pending.localId, conversationId, senderId: me, createdAt: pending.createdAt };
  const { draft } = pending;
  if (draft.kind === 'text') return { ...base, kind: 'text' as const, text: draft.text };
  if (draft.kind === 'image') return { ...base, kind: 'image' as const, image: draft.image, ...(draft.text ? { text: draft.text } : {}) };
  return { ...base, kind: 'audio' as const, audio: draft.audio };
}

/** Messages from two sources, without duplicates, oldest first. */
function mergeMessages(a: MessageWithDetails[], b: MessageWithDetails[]): MessageWithDetails[] {
  const byId = new Map([...a, ...b].map((m) => [m.id, m]));
  return [...byId.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

let localCounter = 0;

const DEMO_MEDIA: DemoMedia = { photos: getSamplePhotos(), voiceMessage: sampleVoiceMessage };

function ConversationScreen({ conversationId }: { conversationId: string }) {
  const me = useCurrentUserId();
  const navigate = useNavigate();
  const fromState = useFromState();
  const { startCall, inCall } = useCalls();
  const [details, setDetails] = useState<ConversationWithDetails | null>();
  const [messages, setMessages] = useState<MessageWithDetails[]>([]);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [typing, setTypingState] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [announcement, setAnnouncement] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [loadError, setLoadError] = useState<Error>();
  const bottomRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const focusFieldNext = useRef(false);
  // Scroll to the newest message, except when older ones were added above.
  const stickToBottom = useRef(true);

  const peer = details?.peer;
  let title = 'Messages';
  if (peer) title = `${peer.name} · Messages`;
  else if (details === null) title = 'Not found';
  useDocumentTitle(title);

  const reloadDetails = useCallback(async () => {
    const next = await getConversation(conversationId);
    setDetails(next);
    return next;
  }, [conversationId]);

  // What the live handler needs from the latest render, without re-subscribing.
  const peerNameRef = useRef('');
  const incomingRequestRef = useRef(false);
  useEffect(() => {
    peerNameRef.current = details?.peer.name ?? '';
    incomingRequestRef.current = details?.incomingRequest ?? false;
  }, [details]);

  // Live updates, subscribed before the first load so nothing in between is missed: new messages,
  // read receipts, typing, and changes such as a block.
  useEffect(
    () =>
      subscribeToConversation(conversationId, (event) => {
        switch (event.type) {
          case 'message.created':
            stickToBottom.current = true;
            setMessages((current) => mergeMessages(current, [event.message]));
            if (event.message.senderId !== me) {
              setTypingState(false);
              setAnnouncement(event.message.kind === 'call' ? 'New call entry' : `New message from ${peerNameRef.current}`);
              if (!incomingRequestRef.current) void markConversationRead(conversationId);
            }
            break;
          case 'member.read':
            if (event.userId !== me) setDetails((current) => (current ? { ...current, peerLastReadAt: event.lastReadAt } : current));
            break;
          case 'typing.changed':
            if (event.userId !== me) setTypingState(event.typing);
            break;
          case 'call.updated':
            break;
          case 'conversation.updated':
            setTypingState(false);
            void reloadDetails().then((next) => {
              if (next === null) void navigate('/messages', { replace: true });
            });
            break;
        }
      }),
    [conversationId, me, reloadDetails, navigate],
  );

  // First load: the conversation and its newest page of messages; then mark it read.
  useEffect(() => {
    let ignore = false;
    Promise.all([getConversation(conversationId), getMessages(conversationId).catch(() => [])]).then(
      ([conversation, page]) => {
        if (ignore) return;
        setDetails(conversation);
        // Merged: a live message may have arrived while this page loaded.
        setMessages((current) => mergeMessages(page, current));
        setHasEarlier(page.length >= MESSAGE_PAGE_SIZE);
        if (conversation && !conversation.incomingRequest) void markConversationRead(conversationId);
      },
      (error: unknown) => {
        if (!ignore) setLoadError(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return () => {
      ignore = true;
    };
  }, [conversationId]);

  useLayoutEffect(() => {
    if (stickToBottom.current) bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, pending.length, typing]);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);
  useDismiss(menuOpen, menuWrapRef, menuButtonRef, closeMenu);

  // After Accept the banner goes: move focus to the message field that replaces it.
  useEffect(() => {
    if (!focusFieldNext.current || !details?.canMessage.allowed) return;
    focusFieldNext.current = false;
    document.querySelector<HTMLTextAreaElement>('main form textarea')?.focus();
  }, [details]);

  if (loadError) throw loadError;
  if (details === null) return <NotFoundPage thing="conversation" />;

  const deliver = (item: PendingMessage) => {
    sendMessage(conversationId, item.draft).then(
      (message) => {
        setPending((current) => current.filter((p) => p.localId !== item.localId));
        setMessages((current) => mergeMessages(current, [message]));
        // A request allows one message: fetch what's allowed now, so the composer closes.
        if (details?.conversation.requestState === 'pending') void reloadDetails();
      },
      (error: unknown) => {
        setPending((current) => current.map((p) => (p.localId === item.localId ? { ...p, status: 'failed' } : p)));
        setAnnouncement('Message not sent');
        if (error instanceof Error && error.name !== 'Error') {
          // A permission or storage problem: say why, and refresh what's allowed.
          setNotice(error.message);
          void reloadDetails();
        }
      },
    );
  };

  const handleSend = (draft: MessageDraft) => {
    localCounter += 1;
    const item: PendingMessage = { localId: `local-${String(localCounter)}`, draft, createdAt: new Date().toISOString(), status: 'sending' };
    stickToBottom.current = true;
    setNotice(undefined);
    setPending((current) => [...current, item]);
    deliver(item);
  };

  const retry = (localId: string) => {
    const item = pending.find((p) => p.localId === localId);
    if (!item) return;
    const again = { ...item, status: 'sending' as const };
    setPending((current) => current.map((p) => (p.localId === localId ? again : p)));
    deliver(again);
  };

  const loadEarlier = async () => {
    const oldest = messages[0]?.createdAt;
    if (!oldest) return;
    setLoadingEarlier(true);
    try {
      const page = await getMessages(conversationId, { before: oldest });
      stickToBottom.current = false;
      setMessages((current) => mergeMessages(page, current));
      setHasEarlier(page.length >= MESSAGE_PAGE_SIZE);
    } catch {
      setNotice('Couldn’t load earlier messages. Please try again.');
    } finally {
      setLoadingEarlier(false);
    }
  };

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setNotice(undefined);
    try {
      await action();
    } catch (error) {
      setNotice(error instanceof Error && error.name !== 'Error' ? error.message : failure);
    }
  };

  const call = (type: CallType) => {
    if (!details) return;
    if (!details.canCall.allowed) {
      setNotice(details.canCall.reason);
      return;
    }
    if (inCall) {
      setNotice('You’re already in a call');
      return;
    }
    void run(() => startCall(conversationId, type), 'The call couldn’t start. Please try again.');
  };

  if (!details || !peer) {
    return (
      <div className={styles.page}>
        <BackLink fallback={{ to: '/messages', label: 'Messages' }} />
        <h1 className="visually-hidden">Conversation</h1>
        <Skeleton variant="post" count={1} label="Loading the conversation…" />
      </div>
    );
  }

  const callBlockedReason = !details.canCall.allowed ? details.canCall.reason : inCall ? 'You’re already in a call' : undefined;
  const lastMine = [...messages].reverse().find((m) => m.senderId === me && m.kind !== 'call');
  const statusOf = (message: MessageWithDetails): MessageStatus | undefined => {
    if (pending.length > 0 || message.id !== lastMine?.id) return undefined;
    return details.peerLastReadAt && details.peerLastReadAt >= message.createdAt ? 'read' : 'sent';
  };
  const lastSending = [...pending].reverse().find((p) => p.status === 'sending')?.localId;

  // A day heading before the first item of each day; pending messages continue the last day.
  const times = [...messages.map((m) => m.createdAt), ...pending.map((p) => p.createdAt)];
  const startsDay = (index: number) => index === 0 || dayKey(times[index - 1] ?? '') !== dayKey(times[index] ?? '');
  const dayHeader = (index: number) =>
    startsDay(index) && (
      <li className={styles.day}>
        <span>{dayLabel(times[index] ?? '')}</span>
      </li>
    );

  return (
    <BackLabelProvider label="the conversation">
      <div className={styles.page}>
        <header className={styles.header}>
          <BackLink fallback={{ to: '/messages', label: 'Messages' }} />
          <div className={styles.headerRow}>
            <Avatar name={peer.name} src={peer.avatarUrl} size="md" decorative to={`/users/${peer.id}`} />
            <h1 className={styles.name}>
              <Link to={`/users/${peer.id}`} state={fromState} className={styles.nameLink}>
                {peer.name}
              </Link>
            </h1>
            <div className={styles.actions}>
              {(['voice', 'video'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  className={buttons.icon}
                  aria-label={`${type === 'voice' ? 'Voice' : 'Video'} call`}
                  aria-disabled={callBlockedReason ? 'true' : undefined}
                  aria-describedby={callBlockedReason ? 'call-unavailable' : undefined}
                  title={callBlockedReason ?? `${type === 'voice' ? 'Voice' : 'Video'} call`}
                  onClick={() => {
                    call(type);
                  }}
                >
                  <Icon name={type === 'voice' ? 'phone' : 'video'} />
                </button>
              ))}
              <div className={styles.menuWrap} ref={menuWrapRef}>
                <button
                  ref={menuButtonRef}
                  type="button"
                  className={buttons.icon}
                  aria-label="More options"
                  aria-expanded={menuOpen}
                  aria-controls="conversation-menu"
                  onClick={() => {
                    setMenuOpen(!menuOpen);
                  }}
                >
                  <Icon name="more" />
                </button>
                {menuOpen && (
                  <ul id="conversation-menu" className={styles.menu}>
                    <li>
                      <button
                        type="button"
                        className={styles.menuItem}
                        onClick={() => {
                          setMenuOpen(false);
                          menuButtonRef.current?.focus();
                          void run(() => (details.blockedByMe ? unblockUser(peer.id) : blockUser(peer.id)), 'That didn’t work. Please try again.');
                        }}
                      >
                        <Icon name="block" />
                        {details.blockedByMe ? `Unblock ${peer.name}` : `Block ${peer.name}`}
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className={styles.menuItem}
                        onClick={() => {
                          setMenuOpen(false);
                          setReporting(true);
                        }}
                      >
                        <Icon name="flag" />
                        Report {peer.name}
                      </button>
                    </li>
                    <li>
                      <Link to="/settings/privacy" state={fromState} className={styles.menuItem}>
                        <Icon name="lock" />
                        Privacy settings
                      </Link>
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </div>
          {callBlockedReason && (
            <p id="call-unavailable" className={styles.callReason}>
              Calls unavailable: {callBlockedReason}
            </p>
          )}
          <div className={styles.typingRow} aria-live="polite">
            {typing && <TypingIndicator name={peer.name} />}
          </div>
        </header>

        {details.blockedByMe && (
          <p className={styles.banner}>
            You blocked {peer.name} ·{' '}
            <button
              type="button"
              className={styles.inlineButton}
              onClick={() => {
                // The banner goes once unblocked: keep focus in the header.
                menuButtonRef.current?.focus();
                void run(() => unblockUser(peer.id), 'Couldn’t unblock. Please try again.');
              }}
            >
              Unblock
            </button>
          </p>
        )}

        {details.incomingRequest && (
          <section className={styles.request} aria-labelledby="request-title">
            <p id="request-title" className={styles.requestText}>
              {peer.name} isn’t a connection. Accept their message?
            </p>
            <div className={styles.requestActions}>
              <button
                type="button"
                className={buttons.primary}
                onClick={() => {
                  focusFieldNext.current = true;
                  void run(() => acceptRequest(conversationId), 'Couldn’t accept. Please try again.');
                }}
              >
                Accept
              </button>
              <button
                type="button"
                className={buttons.secondary}
                onClick={() =>
                  void run(async () => {
                    await deleteConversation(conversationId);
                    await navigate('/messages', { replace: true });
                  }, 'Couldn’t delete. Please try again.')
                }
              >
                Delete
              </button>
              <button
                type="button"
                className={buttons.secondary}
                onClick={() =>
                  void run(async () => {
                    await blockUser(peer.id);
                    await navigate('/messages', { replace: true });
                  }, 'Couldn’t block. Please try again.')
                }
              >
                Block
              </button>
            </div>
          </section>
        )}

        <div className={styles.notice} role="alert">
          {notice}
        </div>
        <p className="visually-hidden" role="status">
          {announcement}
        </p>

        {hasEarlier && (
          <button type="button" className={cx(buttons.secondary, styles.earlier)} disabled={loadingEarlier} onClick={() => void loadEarlier()}>
            {loadingEarlier ? 'Loading…' : 'Load earlier messages'}
          </button>
        )}

        <ol className={styles.messages} aria-label={`Messages with ${peer.name}`}>
          {messages.map((message, index) => (
            <Fragment key={message.id}>
              {dayHeader(index)}
              {message.kind === 'call' ? (
                message.call && (
                  <CallEntry call={message.call} {...(callBlockedReason ? {} : { onCallBack: call })} />
                )
              ) : (
                <MessageBubble message={message} mine={message.senderId === me} senderName={peer.name} status={statusOf(message)} />
              )}
            </Fragment>
          ))}
          {pending.map((item, index) => (
            <Fragment key={item.localId}>
              {dayHeader(messages.length + index)}
              <MessageBubble
                message={draftAsMessage(item, conversationId, me)}
                mine
                senderName={peer.name}
                status={item.status === 'failed' ? 'failed' : item.localId === lastSending ? 'sending' : undefined}
                onRetry={() => {
                  retry(item.localId);
                }}
              />
            </Fragment>
          ))}
        </ol>
        <div ref={bottomRef} />

        <div className={styles.composer}>
          <MessageComposer
            recipientName={peer.name}
            demoMedia={DEMO_MEDIA}
            onSend={handleSend}
            onTyping={(on) => {
              setTyping(conversationId, on);
            }}
            {...(details.canMessage.allowed ? {} : { disabledReason: details.canMessage.reason })}
          />
        </div>

        {reporting && (
          <ReportDialog
            targetLabel={peer.name}
            onSubmit={(reason, note) => reportUser(peer.id, reason, note)}
            onClose={() => {
              setReporting(false);
              menuButtonRef.current?.focus();
            }}
            {...(details.blockedByMe ? {} : { onBlock: () => blockUser(peer.id) })}
          />
        )}
      </div>
    </BackLabelProvider>
  );
}

