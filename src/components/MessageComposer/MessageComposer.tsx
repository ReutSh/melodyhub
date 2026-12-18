import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, SyntheticEvent } from 'react';
import buttons from '../Button/Button.module.css';
import type { MessageAudio, MessageDraft, MessageImage } from '../../types';
import { formatDuration } from '../../utils/format';
import { scalePhoto } from '../../utils/image';
import { Icon } from '../Icon';
import styles from './MessageComposer.module.css';

export interface MessageComposerProps {
  onSend: (draft: MessageDraft) => void;
  /** Called with true while there's text, false once it's sent or cleared. */
  onTyping?: (typing: boolean) => void;
  /** Can't send: the reason is shown in place of the composer. */
  disabledReason?: string;
  /** For the field's accessible name: "Message Kofi Mensah". */
  recipientName: string;
  /** Stage 1 media: sample photos to pick from, and the clip a simulated recording sends. */
  demoMedia: DemoMedia;
}

export interface DemoMedia {
  photos: readonly MessageImage[];
  voiceMessage: (index: number, durationSeconds: number) => MessageAudio;
}

type Mode = { kind: 'idle' } | { kind: 'choosingPhoto' } | { kind: 'recording'; startedAt: number };

/**
 * The composer (specs/product.md §12.1, specs/stage-1.md §14.4). Enter sends, Shift+Enter adds a line.
 * Photos come from the demo samples or a chosen file (scaled down); a voice message is simulated:
 * no microphone is opened, and Stop sends a sample clip of the "recorded" length.
 */
export function MessageComposer({ onSend, onTyping, disabledReason, recipientName, demoMedia }: MessageComposerProps) {
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<MessageImage>();
  const [mode, setMode] = useState<Mode>({ kind: 'idle' });
  const [photoError, setPhotoError] = useState<string>();
  const [elapsed, setElapsed] = useState(0);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoButtonRef = useRef<HTMLButtonElement>(null);
  const pickerId = useId();
  const audioIndex = useRef(0);
  // The field isn't on screen while recording: focus it once it's back.
  const focusFieldNext = useRef(false);
  const stopRef = useRef<HTMLButtonElement>(null);

  // The recording timer: whole seconds since Record.
  useEffect(() => {
    if (mode.kind !== 'recording') return;
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - mode.startedAt) / 1000));
    }, 250);
    return () => {
      clearInterval(timer);
    };
  }, [mode]);

  // Recording replaces the field: focus "Stop and send" so focus isn't lost.
  useEffect(() => {
    if (mode.kind === 'recording') stopRef.current?.focus();
  }, [mode.kind]);

  useEffect(() => {
    if (mode.kind === 'idle' && focusFieldNext.current) {
      focusFieldNext.current = false;
      textRef.current?.focus();
    }
  }, [mode]);

  if (disabledReason) {
    return (
      <p className={styles.disabled} role="note">
        <Icon name="lock" />
        {disabledReason}
      </p>
    );
  }

  const send = () => {
    const trimmed = text.trim();
    if (photo) {
      onSend({ kind: 'image', image: photo, ...(trimmed ? { text: trimmed } : {}) });
      setPhoto(undefined);
    } else if (trimmed) {
      onSend({ kind: 'text', text: trimmed });
    } else {
      return;
    }
    setText('');
    onTyping?.(false);
    textRef.current?.focus();
  };

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    send();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // IME composition (e.g. Japanese input) uses Enter to confirm a word: don't send then.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    onTyping?.(event.target.value.trim() !== '');
  };

  const choosePhoto = (image: MessageImage) => {
    setPhoto(image);
    setPhotoError(undefined);
    setMode({ kind: 'idle' });
    textRef.current?.focus();
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const scaled = await scalePhoto(file);
      choosePhoto({ ...scaled, alt: `Photo: ${file.name}` });
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'That photo couldn’t be added.');
    }
  };

  const stopRecording = (sendIt: boolean) => {
    if (mode.kind !== 'recording') return;
    const seconds = Math.max(1, Math.floor((Date.now() - mode.startedAt) / 1000));
    setMode({ kind: 'idle' });
    setElapsed(0);
    if (sendIt) {
      onSend({ kind: 'audio', audio: demoMedia.voiceMessage(audioIndex.current, seconds) });
      audioIndex.current += 1;
    }
    focusFieldNext.current = true;
  };

  if (mode.kind === 'recording') {
    return (
      <div className={styles.recording}>
        <span className={styles.recDot} aria-hidden="true" />
        {/* The count isn't announced every second: only "Recording…" is. */}
        <p className={styles.recText}>
          <span role="status">Recording…</span> <span aria-hidden="true">{formatDuration(elapsed)}</span>{' '}
          <span className={styles.demoNote}>(demo: no microphone is used)</span>
        </p>
        <button type="button" className={buttons.secondary} onClick={() => { stopRecording(false); }}>
          Cancel
        </button>
        <button ref={stopRef} type="button" className={buttons.primary} onClick={() => { stopRecording(true); }}>
          Stop and send
        </button>
      </div>
    );
  }

  const canSend = Boolean(photo) || text.trim() !== '';

  return (
    <form className={styles.composer} onSubmit={handleSubmit}>
      {mode.kind === 'choosingPhoto' && (
        <div className={styles.picker} id={pickerId} role="group" aria-label="Add a photo">
          <p className={styles.pickerTitle}>Sample photos</p>
          <ul className={styles.samples}>
            {demoMedia.photos.map((sample) => (
              <li key={sample.url}>
                <button type="button" className={styles.sample} onClick={() => { choosePhoto(sample); }} aria-label={`Choose sample photo: ${sample.alt}`}>
                  <img src={sample.url.replace(/\/\d+\/\d+$/, '/160/120')} alt="" width={160} height={120} loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.pickerActions}>
            <button type="button" className={buttons.secondary} onClick={() => fileRef.current?.click()}>
              Choose a file…
            </button>
            <button
              type="button"
              className={buttons.ghost}
              onClick={() => {
                setMode({ kind: 'idle' });
                photoButtonRef.current?.focus();
              }}
            >
              Close
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" tabIndex={-1} aria-hidden="true" onChange={(event) => void handleFile(event)} />
        </div>
      )}
      {photoError && (
        <p className={styles.error} role="alert">
          {photoError}
        </p>
      )}
      {photo && (
        <div className={styles.attachment}>
          <img src={photo.url} alt={photo.alt} className={styles.thumb} />
          <span className={styles.attachmentText}>Photo ready to send. Add a caption if you like.</span>
          <button type="button" className={buttons.ghost} onClick={() => { setPhoto(undefined); textRef.current?.focus(); }}>
            Remove photo
          </button>
        </div>
      )}
      <div className={styles.row}>
        <button
          ref={photoButtonRef}
          type="button"
          className={buttons.icon}
          aria-label="Add photo"
          aria-expanded={mode.kind === 'choosingPhoto'}
          aria-controls={mode.kind === 'choosingPhoto' ? pickerId : undefined}
          onClick={() => {
            setMode(mode.kind === 'choosingPhoto' ? { kind: 'idle' } : { kind: 'choosingPhoto' });
          }}
        >
          <Icon name="image" />
        </button>
        <button
          type="button"
          className={buttons.icon}
          aria-label="Record voice message"
          onClick={() => {
            setMode({ kind: 'recording', startedAt: Date.now() });
          }}
        >
          <Icon name="mic" />
        </button>
        <label className={styles.field}>
          <span className="visually-hidden">Message {recipientName}</span>
          <textarea
            ref={textRef}
            className={styles.input}
            rows={1}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={photo ? 'Add a caption…' : 'Write a message…'}
            maxLength={2000}
          />
        </label>
        <button type="submit" className={buttons.primary} disabled={!canSend}>
          Send
        </button>
      </div>
    </form>
  );
}
