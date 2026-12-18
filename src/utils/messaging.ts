import type { Call, Message } from '../types';

/** "0:09", "2:14", "1:02:03". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h > 0 ? `${String(h)}:${String(m).padStart(2, '0')}:${s}` : `${String(m)}:${s}`;
}

const TYPE_LABEL = { voice: 'Voice call', video: 'Video call' } as const;

/** A call entry's text (specs/product.md §12.2): "Video call · 2:14", "Missed voice call", "Declined", "Cancelled". */
export function callEntryLabel(call: Pick<Call, 'type' | 'status' | 'durationSeconds'>): string {
  switch (call.status) {
    case 'ended':
      return `${TYPE_LABEL[call.type]} · ${formatDuration(call.durationSeconds ?? 0)}`;
    case 'missed':
      return `Missed ${call.type} call`;
    case 'declined':
      return 'Declined';
    case 'cancelled':
      return 'Cancelled';
    case 'failed':
      return 'Call failed';
    case 'ringing':
    case 'ongoing':
      return `${TYPE_LABEL[call.type]} in progress`;
  }
}

/** An inbox preview: the text, or "Photo", "Voice message · 0:12", or the call entry. */
export function messagePreview(message: Message, call?: Call): string {
  switch (message.kind) {
    case 'text':
      return message.text;
    case 'image':
      return message.text ? `Photo · ${message.text}` : 'Photo';
    case 'audio':
      return `Voice message · ${formatDuration(message.audio.durationSeconds)}`;
    case 'call':
      return call ? callEntryLabel(call) : 'Call';
  }
}

/** The first name, for "Kofi is typing…" and "Calling Kofi…". Bands keep their whole name. */
export function firstName(name: string): string {
  const [first = name] = name.trim().split(/\s+/);
  return name.trim().startsWith('The ') ? name.trim() : first;
}
