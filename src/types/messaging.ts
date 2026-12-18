import type { User } from './user';

/**
 * Messaging, calls and safety (specs/product.md §7, §12; specs/stage-1.md §14.4).
 * Every time is a UTC ISO-8601 string.
 */

/** Who may start a conversation or a call with someone (product §12.3). */
export type PrivacyLevel = 'everyone' | 'connections' | 'nobody';

export interface PrivacySettings {
  whoCanMessage: PrivacyLevel;
  whoCanCall: PrivacyLevel;
}

/** Stage 1: read-only mock data, so "connections only" and message requests can work. */
export interface Connection {
  id: string;
  followerId: string;
  followeeId: string;
  status: 'connected';
  createdAt: string;
}

export interface Conversation {
  id: string;
  /** 'group' comes later (Stage 3+). */
  kind: 'direct';
  /** Who started it: "Nobody" still lets conversations you started work both ways. */
  createdBy: string;
  createdAt: string;
  lastActivityAt: string;
  /** 'pending' is a message request from a non-connection, until the recipient accepts. */
  requestState: 'accepted' | 'pending';
  /** The sender of a pending request. */
  requestedBy?: string;
}

/** Read state is per member, so "Read" and unread counts work the same way when groups arrive. */
export interface ConversationMember {
  conversationId: string;
  userId: string;
  joinedAt: string;
  /** Messages up to this time have been seen. */
  lastReadAt?: string;
}

export interface MessageImage {
  url: string;
  width: number;
  height: number;
  alt: string;
}

export interface MessageAudio {
  url: string;
  durationSeconds: number;
}

interface MessageBase {
  id: string;
  conversationId: string;
  senderId: string;
  createdAt: string;
}

export type Message =
  | (MessageBase & { kind: 'text'; text: string })
  | (MessageBase & { kind: 'image'; image: MessageImage; text?: string })
  | (MessageBase & { kind: 'audio'; audio: MessageAudio })
  /** A call entry; its sender is the caller. */
  | (MessageBase & { kind: 'call'; callId: string });

export type MessageKind = Message['kind'];

/** What the composer sends. */
export type MessageDraft =
  | { kind: 'text'; text: string }
  | { kind: 'image'; image: MessageImage; text?: string }
  | { kind: 'audio'; audio: MessageAudio };

export type CallType = 'voice' | 'video';
export type CallStatus = 'ringing' | 'ongoing' | 'ended' | 'missed' | 'declined' | 'cancelled' | 'failed';

export interface Call {
  id: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
  type: CallType;
  status: CallStatus;
  createdAt: string;
  /** When it was answered. */
  startedAt?: string;
  endedAt?: string;
  durationSeconds?: number;
}

export interface CallWithPeer extends Call {
  /** The other person, from the current user's side. */
  peer: User;
}

export interface Block {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other';

export interface Report {
  id: string;
  reporterId: string;
  target: { type: 'user'; userId: string } | { type: 'message'; messageId: string };
  reason: ReportReason;
  note?: string;
  createdAt: string;
  status: 'open' | 'reviewed';
}

/** Whether the current user may do something, and why not. */
export type Permission = { allowed: true } | { allowed: false; reason: string };

/** An inbox row. */
export interface ConversationSummary {
  id: string;
  peer: User;
  /** Text for the row: the message, or "Photo", "Voice message · 0:12", "Video call · 2:14", "Missed voice call". */
  preview: string;
  /** Whether the latest message is mine ("You: …"). */
  previewIsMine: boolean;
  lastActivityAt: string;
  unreadCount: number;
  requestState: Conversation['requestState'];
  /** A pending request the current user received (shown under Requests). */
  incomingRequest: boolean;
}

/** A message as the conversation screen shows it. */
export type MessageWithDetails = Message & {
  /** The call, for call entries. */
  call?: Call;
};

export interface ConversationWithDetails {
  conversation: Conversation;
  peer: User;
  /** When the other person last read the conversation: my messages before this show "Read". */
  peerLastReadAt?: string;
  canMessage: Permission;
  canCall: Permission;
  blockedByMe: boolean;
  incomingRequest: boolean;
}
