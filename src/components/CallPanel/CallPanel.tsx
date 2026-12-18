import { useEffect, useId, useRef, useState } from 'react';
import type { CallWithPeer } from '../../types';
import { formatDuration } from '../../utils/format';
import { firstName } from '../../utils/messaging';
import { cx } from '../../utils/cx';
import { Avatar } from '../Avatar';
import { Icon } from '../Icon';
import styles from './CallPanel.module.css';

export interface CallPanelProps {
  call: CallWithPeer;
  direction: 'outgoing' | 'incoming';
  muted: boolean;
  cameraOn: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  /** The other person's video in a video call (Stage 1: a looping sample clip). */
  remoteVideoUrl: string;
}

/** Whole seconds since the call connected, ticking while it's on. */
function useElapsed(startedAt: string | undefined): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => {
      clearInterval(timer);
    };
  }, [startedAt]);
  return startedAt ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000)) : 0;
}

/**
 * The call overlay (specs/product.md §12.2): a modal dialog above every screen, so a call survives
 * navigation. Focus stays inside (showModal makes the page inert). Every control is a labelled
 * button whose label says what it will do; state changes are announced ("Microphone muted").
 * The timer is a role="timer" (not live), so it's read on request, not every second.
 */
export function CallPanel({ call, direction, muted, cameraOn, onAccept, onDecline, onEnd, onToggleMute, onToggleCamera, remoteVideoUrl }: CallPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const elapsed = useElapsed(call.status === 'ongoing' ? call.startedAt : undefined);
  // The latest control change ("Microphone muted"); otherwise the stage ("Connected with …").
  const [toggleMessage, setToggleMessage] = useState('');
  const ringing = call.status === 'ringing';
  const video = call.type === 'video';
  const name = firstName(call.peer.name);

  // Open while mounted. Only End, Cancel, Accept or Decline closes it: if the browser closes the
  // dialog anyway (Chrome lets a repeated Escape through), it opens again.
  const unmounting = useRef(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    unmounting.current = false;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      unmounting.current = true;
      dialog?.close();
    };
  }, []);

  // Focus the main action whenever the stage changes (ringing → connected).
  useEffect(() => {
    primaryRef.current?.focus();
  }, [call.status]);

  const toggle = (action: () => void, message: string) => {
    action();
    setToggleMessage(message);
  };

  const announcement = toggleMessage || (call.status === 'ongoing' ? `Connected with ${call.peer.name}` : '');
  const heading = ringing ? (direction === 'outgoing' ? `Calling ${name}…` : `Incoming ${call.type} call`) : call.peer.name;

  return (
    <dialog
      ref={dialogRef}
      className={cx(styles.panel, video && call.status === 'ongoing' && styles.videoOn)}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape doesn't hang up by accident: End is a deliberate button.
        event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.preventDefault();
      }}
      onClose={() => {
        const dialog = dialogRef.current;
        if (!unmounting.current && dialog && !dialog.open) dialog.showModal();
      }}
    >
      {video && call.status === 'ongoing' && (
        <video className={styles.remoteVideo} src={remoteVideoUrl} autoPlay muted loop playsInline aria-hidden="true" />
      )}

      <div className={styles.content}>
        <div className={cx(styles.avatar, ringing && styles.ringing)}>
          <Avatar name={call.peer.name} src={call.peer.avatarUrl} size="lg" decorative />
        </div>
        <h2 id={titleId} className={styles.title}>
          {heading}
        </h2>
        {ringing && direction === 'incoming' && <p className={styles.subtitle}>{call.peer.name}</p>}
        {call.status === 'ongoing' && (
          <p className={styles.subtitle}>
            {video ? 'Video call' : 'Voice call'} ·{' '}
            <span role="timer" aria-label={`Call time ${formatDuration(elapsed)}`} className={styles.timer}>
              {formatDuration(elapsed)}
            </span>
          </p>
        )}
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
      </div>

      {video && call.status === 'ongoing' && (
        <div className={cx(styles.selfView, !cameraOn && styles.selfOff)}>
          {cameraOn ? 'Camera preview (demo)' : 'Camera off'}
        </div>
      )}

      <div className={styles.controls}>
        {ringing && direction === 'incoming' ? (
          <>
            <button type="button" className={cx(styles.control, styles.end)} onClick={onDecline}>
              <Icon name="hangUp" />
              Decline
            </button>
            <button ref={primaryRef} type="button" className={cx(styles.control, styles.accept)} onClick={onAccept}>
              <Icon name={video ? 'video' : 'phone'} />
              Accept
            </button>
          </>
        ) : (
          <>
            {call.status === 'ongoing' && (
              <button type="button" className={styles.control} onClick={() => { toggle(onToggleMute, muted ? 'Microphone on' : 'Microphone muted'); }}>
                <Icon name={muted ? 'micOff' : 'mic'} />
                {muted ? 'Unmute' : 'Mute'}
              </button>
            )}
            {call.status === 'ongoing' && video && (
              <button type="button" className={styles.control} onClick={() => { toggle(onToggleCamera, cameraOn ? 'Camera turned off' : 'Camera turned on'); }}>
                <Icon name={cameraOn ? 'video' : 'videoOff'} />
                {cameraOn ? 'Turn camera off' : 'Turn camera on'}
              </button>
            )}
            <button ref={primaryRef} type="button" className={cx(styles.control, styles.end)} onClick={onEnd}>
              <Icon name="hangUp" />
              {ringing ? 'Cancel' : 'End'}
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
