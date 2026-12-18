import type {
  Call,
  MessageAudio,
  MessageImage,
  Conversation,
  ConversationSummary,
  ConversationWithDetails,
  Message,
  MessageDraft,
  MessageWithDetails,
  Permission,
  PrivacySettings,
  ReportReason,
  User,
} from '../types';
import { DEMO_PHOTOS, demoAudio } from '../mocks/demoMedia';
import { messagePreview } from '../utils/messaging';
import { areConnected } from './connections';
import { delay, simulateWrite } from './delay';
import { REPLY_TIMING, replyLine } from './demo/scripts';
import { createEmitter } from './events';
import { callPermission, hasBlocked, messagePermission } from './permissions';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore, store } from './store';

/**
 * Messaging (specs/stage-1.md §14.4, §14.7; specs/product.md §12). Stage 1 keeps everything in the
 * demo store and plays the other person with scripted replies; Stage 2 swaps in a real backend with
 * the same functions. Every function returns copies.
 */

export type ConversationEvent =
  | { type: 'message.created'; message: MessageWithDetails }
  | { type: 'member.read'; userId: string; lastReadAt: string }
  | { type: 'typing.changed'; userId: string; typing: boolean }
  | { type: 'call.updated'; call: Call }
  /** Something else changed (a block, an accepted request): fetch the conversation again. */
  | { type: 'conversation.updated' };

export interface InboxEvent {
  type: 'inbox.changed';
  /** The current user's unread total, as the Messages tab shows it. */
  unreadTotal: number;
}

export type Unsubscribe = () => void;

/** Refused because of a block, a privacy setting, or a pending request. `message` is the reason to show. */
export class MessagingPermissionError extends Error {
  override readonly name = 'MessagingPermissionError';
}

const conversationEvents = createEmitter<ConversationEvent>();
const inboxEvents = createEmitter<InboxEvent>();

// ---------------------------------------------------------------------------------------------
// Helpers (also used by calls.ts)

export function findConversation(id: string): Conversation | undefined {
  return store.conversations.find((c) => c.id === id);
}

export function isMember(conversationId: string, userId: string): boolean {
  return store.conversationMembers.some((m) => m.conversationId === conversationId && m.userId === userId);
}

export function peerIdOf(conversationId: string, userId: string): string | undefined {
  return store.conversationMembers.find((m) => m.conversationId === conversationId && m.userId !== userId)?.userId;
}

export function userOrThrow(id: string): User {
  const user = store.users.find((candidate) => candidate.id === id);
  if (!user) throw new Error(`User ${id} doesn’t exist`);
  return user;
}

function withCall(message: Message): MessageWithDetails {
  if (message.kind !== 'call') return message;
  const call = store.calls.find((c) => c.id === message.callId);
  return call ? { ...message, call } : message;
}

function lastReadAtOf(conversationId: string, userId: string): string | undefined {
  return store.conversationMembers.find((m) => m.conversationId === conversationId && m.userId === userId)?.lastReadAt;
}

function messagesOf(conversationId: string): Message[] {
  return store.messages.filter((m) => m.conversationId === conversationId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** A missed call is news; a call I answered, declined or made isn't. */
function countsAsUnread(message: Message): boolean {
  if (message.kind !== 'call') return true;
  return store.calls.find((c) => c.id === message.callId)?.status === 'missed';
}

/** Messages from the other person since I last read the conversation, plus missed calls. */
function unreadCount(conversationId: string, userId: string): number {
  const lastReadAt = lastReadAtOf(conversationId, userId);
  return store.messages.filter(
    (m) =>
      m.conversationId === conversationId &&
      m.senderId !== userId &&
      (lastReadAt === undefined || m.createdAt > lastReadAt) &&
      countsAsUnread(m),
  ).length;
}

function conversationsFor(userId: string): Conversation[] {
  // A conversation opened but never written in stays out of the inbox.
  return store.conversations.filter((c) => isMember(c.id, userId) && store.messages.some((m) => m.conversationId === c.id));
}

function isIncomingRequest(conversation: Conversation, userId: string): boolean {
  return conversation.requestState === 'pending' && conversation.requestedBy !== userId;
}

/**
 * The Messages tab's number (product §12.1): unread messages in accepted conversations, plus one for
 * each pending request I received.
 */
export function unreadTotalFor(userId: string): number {
  return conversationsFor(userId).reduce(
    (total, c) => total + (isIncomingRequest(c, userId) ? 1 : c.requestState === 'accepted' ? unreadCount(c.id, userId) : 0),
    0,
  );
}

/** Tells listeners that a conversation and the inbox changed. Also used by calls.ts. */
export function emitConversation(conversationId: string, event: ConversationEvent): void {
  conversationEvents.emit(conversationId, event);
}

export function emitInboxChanged(): void {
  inboxEvents.emit('inbox', { type: 'inbox.changed', unreadTotal: unreadTotalFor(getCurrentUserId()) });
}

function touch(conversation: Conversation, at: string): void {
  if (at > conversation.lastActivityAt) conversation.lastActivityAt = at;
}

function setLastReadAt(conversationId: string, userId: string, at: string): void {
  const member = store.conversationMembers.find((m) => m.conversationId === conversationId && m.userId === userId);
  if (member && (member.lastReadAt === undefined || at > member.lastReadAt)) member.lastReadAt = at;
}

/** Adds a message to the store (no latency, no permission check) and tells listeners. Used by calls.ts. */
export function appendMessage(message: Message): MessageWithDetails {
  store.messages.push(message);
  const conversation = findConversation(message.conversationId);
  if (conversation) touch(conversation, message.createdAt);
  // My own messages count as read by me.
  setLastReadAt(message.conversationId, message.senderId, message.createdAt);
  const details = withCall(message);
  emitConversation(message.conversationId, { type: 'message.created', message: structuredClone(details) });
  emitInboxChanged();
  return details;
}

/**
 * A simulated network write that is dropped if the demo data is reset meanwhile (specs/stage-1.md
 * §14.2): nothing from the old data may reach the new copy.
 */
async function guardedWrite(): Promise<void> {
  const generation = getStoreGeneration();
  await simulateWrite();
  if (getStoreGeneration() !== generation) throw new Error('The demo data was reset while saving');
}

let idCounter = 0;
/** Unique ids for new rows, stable across a refresh because they include the time. */
export function newId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function requireMembership(conversationId: string): { me: string; conversation: Conversation; peer: User } {
  const me = getCurrentUserId();
  const conversation = findConversation(conversationId);
  const peerId = peerIdOf(conversationId, me);
  if (!conversation || !isMember(conversationId, me) || !peerId) throw new Error('Conversation not found');
  return { me, conversation, peer: userOrThrow(peerId) };
}

// ---------------------------------------------------------------------------------------------
// Reading

export async function listConversations(): Promise<ConversationSummary[]> {
  await delay();
  const me = getCurrentUserId();
  const summaries = conversationsFor(me).flatMap((conversation): ConversationSummary[] => {
    const peerId = peerIdOf(conversation.id, me);
    const last = messagesOf(conversation.id).at(-1);
    if (!peerId || !last) return [];
    const call = last.kind === 'call' ? store.calls.find((c) => c.id === last.callId) : undefined;
    return [
      {
        id: conversation.id,
        peer: userOrThrow(peerId),
        preview: messagePreview(last, call),
        previewIsMine: last.senderId === me,
        lastActivityAt: conversation.lastActivityAt,
        unreadCount: unreadCount(conversation.id, me),
        requestState: conversation.requestState,
        incomingRequest: isIncomingRequest(conversation, me),
      },
    ];
  });
  summaries.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return structuredClone(summaries);
}

export async function getUnreadTotal(): Promise<number> {
  await delay(0, 0);
  return unreadTotalFor(getCurrentUserId());
}

/** The conversation, or null if it doesn't exist or I'm not in it (the screen shows Not Found). */
export async function getConversation(id: string): Promise<ConversationWithDetails | null> {
  await delay();
  const me = getCurrentUserId();
  const conversation = findConversation(id);
  const peerId = peerIdOf(id, me);
  if (!conversation || !isMember(id, me) || !peerId) return null;
  const peer = userOrThrow(peerId);
  const peerLastReadAt = lastReadAtOf(id, peerId);
  return structuredClone({
    conversation,
    peer,
    ...(peerLastReadAt ? { peerLastReadAt } : {}),
    canMessage: messagePermission(me, peer, conversation),
    canCall: callPermission(me, peer, conversation),
    blockedByMe: hasBlocked(me, peerId),
    incomingRequest: isIncomingRequest(conversation, me),
  });
}

export const MESSAGE_PAGE_SIZE = 50;

/** A page of messages, oldest first: the newest `limit` messages created before `before`. */
export async function getMessages(conversationId: string, { before, limit = MESSAGE_PAGE_SIZE }: { before?: string; limit?: number } = {}): Promise<MessageWithDetails[]> {
  await delay();
  requireMembership(conversationId);
  const all = messagesOf(conversationId).filter((m) => before === undefined || m.createdAt < before);
  return structuredClone(all.slice(-limit).map(withCall));
}

// ---------------------------------------------------------------------------------------------
// Writing

/**
 * The conversation with this user: the existing one, or a new one. A new conversation with someone
 * I'm not connected to is a message request (product §12.3).
 * Rejects with MessagingPermissionError when blocked or their settings don't allow it.
 */
export async function openDirectConversation(userId: string): Promise<ConversationSummary> {
  await delay();
  const me = getCurrentUserId();
  if (userId === me) throw new Error('You can’t message yourself');
  const peer = userOrThrow(userId);
  let conversation = store.conversations.find((c) => isMember(c.id, me) && isMember(c.id, userId));
  if (!conversation) {
    const permission = messagePermission(me, peer);
    if (!permission.allowed) throw new MessagingPermissionError(permission.reason);
    const now = new Date().toISOString();
    const connected = areConnected(me, userId);
    conversation = {
      id: newId('cv'),
      kind: 'direct',
      createdBy: me,
      createdAt: now,
      lastActivityAt: now,
      requestState: connected ? 'accepted' : 'pending',
      ...(connected ? {} : { requestedBy: me }),
    };
    store.conversations.push(conversation);
    store.conversationMembers.push({ conversationId: conversation.id, userId: me, joinedAt: now, lastReadAt: now }, { conversationId: conversation.id, userId, joinedAt: now });
    saveStore();
  }
  return structuredClone({
    id: conversation.id,
    peer,
    preview: '',
    previewIsMine: false,
    lastActivityAt: conversation.lastActivityAt,
    unreadCount: unreadCount(conversation.id, me),
    requestState: conversation.requestState,
    incomingRequest: isIncomingRequest(conversation, me),
  });
}

/** Thrown when the browser can't store a photo (localStorage is full). */
export class StorageFullError extends Error {
  override readonly name = 'StorageFullError';
}

export async function sendMessage(conversationId: string, draft: MessageDraft): Promise<MessageWithDetails> {
  const { me, conversation, peer } = requireMembership(conversationId);
  const permission = messagePermission(me, peer, conversation);
  if (!permission.allowed) throw new MessagingPermissionError(permission.reason);
  const generation = getStoreGeneration();
  await simulateWrite();
  if (getStoreGeneration() !== generation || !findConversation(conversationId)) {
    throw new Error('The demo data was reset while sending');
  }
  // Checked again: a block can land while the message is in flight.
  const recheck = messagePermission(me, peer, conversation);
  if (!recheck.allowed) throw new MessagingPermissionError(recheck.reason);

  const base = { id: newId('m'), conversationId, senderId: me, createdAt: new Date().toISOString() };
  const message: Message =
    draft.kind === 'text'
      ? { ...base, kind: 'text', text: draft.text }
      : draft.kind === 'image'
        ? { ...base, kind: 'image', image: draft.image, ...(draft.text ? { text: draft.text } : {}) }
        : { ...base, kind: 'audio', audio: draft.audio };
  const previousActivity = conversation.lastActivityAt;
  const previousRead = lastReadAtOf(conversationId, me);
  store.messages.push(message);
  touch(conversation, message.createdAt);
  setLastReadAt(conversationId, me, message.createdAt);
  if (!saveStore() && draft.kind === 'image') {
    // A photo that can't be saved would vanish on refresh: undo it and say so instead.
    store.messages.splice(store.messages.indexOf(message), 1);
    conversation.lastActivityAt = previousActivity;
    const member = store.conversationMembers.find((m) => m.conversationId === conversationId && m.userId === me);
    if (member) {
      if (previousRead === undefined) delete member.lastReadAt;
      else member.lastReadAt = previousRead;
    }
    throw new StorageFullError('Not sent: there’s no space left to save this photo on this device.');
  }
  const details = withCall(message);
  emitConversation(conversationId, { type: 'message.created', message: structuredClone(details) });
  emitInboxChanged();
  scheduleReply(conversationId, me, peer.id, generation);
  return structuredClone(details);
}

/**
 * The other person's scripted response (specs/stage-1.md §14.4): they read it, type, then reply.
 * Only in accepted conversations with no block either way. A newer message restarts the script,
 * so a burst of messages gets one reply.
 */
const replyTimers = new Map<string, ReturnType<typeof setTimeout>[]>();

function scheduleReply(conversationId: string, me: string, peerId: string, generation: number): void {
  const conversation = findConversation(conversationId);
  if (conversation?.requestState !== 'accepted' || hasBlocked(me, peerId) || hasBlocked(peerId, me)) return;
  replyTimers.get(conversationId)?.forEach(clearTimeout);
  const stillValid = () =>
    getStoreGeneration() === generation && findConversation(conversationId) !== undefined && !hasBlocked(me, peerId) && !hasBlocked(peerId, me);
  const timers = [
    setTimeout(() => {
      if (!stillValid()) return;
      const at = new Date().toISOString();
      setLastReadAt(conversationId, peerId, at);
      saveStore();
      emitConversation(conversationId, { type: 'member.read', userId: peerId, lastReadAt: at });
    }, REPLY_TIMING.readAfterMs),
    setTimeout(() => {
      if (stillValid()) emitConversation(conversationId, { type: 'typing.changed', userId: peerId, typing: true });
    }, REPLY_TIMING.typingAfterMs),
    setTimeout(() => {
      replyTimers.delete(conversationId);
      // Always stop "typing…", even when the reply is cancelled.
      emitConversation(conversationId, { type: 'typing.changed', userId: peerId, typing: false });
      if (!stillValid()) return;
      const sentBefore = store.messages.filter((m) => m.conversationId === conversationId && m.senderId === peerId && m.kind === 'text').length;
      appendMessage({
        id: newId('m'),
        conversationId,
        senderId: peerId,
        createdAt: new Date().toISOString(),
        kind: 'text',
        text: replyLine(peerId, sentBefore),
      });
      saveStore();
    }, REPLY_TIMING.replyAfterMs),
  ];
  replyTimers.set(conversationId, timers);
}

/** Marks everything in the conversation read by me. Not a simulated network write: it never fails. */
export function markConversationRead(id: string): Promise<void> {
  const me = getCurrentUserId();
  if (!isMember(id, me)) return Promise.resolve();
  const latest = messagesOf(id).at(-1)?.createdAt;
  const before = lastReadAtOf(id, me);
  if (latest && (before === undefined || latest > before)) {
    setLastReadAt(id, me, latest);
    saveStore();
    emitConversation(id, { type: 'member.read', userId: me, lastReadAt: latest });
    emitInboxChanged();
  }
  return Promise.resolve();
}

/** Stage 1: the mock people don't watch, so this does nothing. Stage 2: a Broadcast message. */
export const setTyping: (conversationId: string, typing: boolean) => void = () => undefined;

export function subscribeToConversation(id: string, onEvent: (event: ConversationEvent) => void): Unsubscribe {
  return conversationEvents.on(id, onEvent);
}

export function subscribeToInbox(onEvent: (event: InboxEvent) => void): Unsubscribe {
  return inboxEvents.on('inbox', onEvent);
}

// ---------------------------------------------------------------------------------------------
// Requests, blocks and reports

export async function acceptRequest(id: string): Promise<void> {
  const { me, conversation } = requireMembership(id);
  if (!isIncomingRequest(conversation, me)) return;
  await guardedWrite();
  // The object read before the wait may have been replaced: work on the live row.
  const live = findConversation(id);
  if (!live) return;
  live.requestState = 'accepted';
  delete live.requestedBy;
  const latest = messagesOf(id).at(-1)?.createdAt;
  if (latest) setLastReadAt(id, me, latest);
  saveStore();
  emitConversation(id, { type: 'conversation.updated' });
  emitInboxChanged();
}

/** Removes the conversation for both people (Stage 1 has no per-member hiding yet). */
export async function deleteConversation(id: string): Promise<void> {
  requireMembership(id);
  await guardedWrite();
  removeConversation(id);
  saveStore();
  emitConversation(id, { type: 'conversation.updated' });
  emitInboxChanged();
}

function removeConversation(id: string): void {
  replyTimers.get(id)?.forEach(clearTimeout);
  replyTimers.delete(id);
  store.conversations = store.conversations.filter((c) => c.id !== id);
  store.conversationMembers = store.conversationMembers.filter((m) => m.conversationId !== id);
  store.messages = store.messages.filter((m) => m.conversationId !== id);
  store.calls = store.calls.filter((c) => c.conversationId !== id);
}

function conversationWith(me: string, userId: string): Conversation | undefined {
  return store.conversations.find((c) => isMember(c.id, me) && isMember(c.id, userId));
}

/**
 * Blocks a user: neither of you can message or call the other. Blocking someone whose request is
 * waiting also deletes the request.
 */
export async function blockUser(userId: string): Promise<void> {
  const me = getCurrentUserId();
  if (userId === me) throw new Error('You can’t block yourself');
  userOrThrow(userId);
  await guardedWrite();
  if (!hasBlocked(me, userId)) store.blocks.push({ blockerId: me, blockedId: userId, createdAt: new Date().toISOString() });
  const conversation = conversationWith(me, userId);
  if (conversation && isIncomingRequest(conversation, me)) removeConversation(conversation.id);
  saveStore();
  if (conversation) emitConversation(conversation.id, { type: 'conversation.updated' });
  emitInboxChanged();
}

export async function unblockUser(userId: string): Promise<void> {
  const me = getCurrentUserId();
  await guardedWrite();
  store.blocks = store.blocks.filter((b) => !(b.blockerId === me && b.blockedId === userId));
  saveStore();
  const conversation = conversationWith(me, userId);
  if (conversation) emitConversation(conversation.id, { type: 'conversation.updated' });
}

export async function getBlockedUsers(): Promise<User[]> {
  await delay();
  const me = getCurrentUserId();
  return structuredClone(store.blocks.filter((b) => b.blockerId === me).map((b) => userOrThrow(b.blockedId)));
}

/** Whether I blocked them, for the profile ("You blocked {name} · Unblock"). */
export async function isBlockedByMe(userId: string): Promise<boolean> {
  await delay(0, 0);
  return hasBlocked(getCurrentUserId(), userId);
}

async function addReport(target: { type: 'user'; userId: string } | { type: 'message'; messageId: string }, reason: ReportReason, note?: string): Promise<void> {
  const me = getCurrentUserId();
  await guardedWrite();
  const trimmed = note?.trim();
  store.reports.push({ id: newId('r'), reporterId: me, target, reason, ...(trimmed ? { note: trimmed } : {}), createdAt: new Date().toISOString(), status: 'open' });
  saveStore();
}

export function reportUser(userId: string, reason: ReportReason, note?: string): Promise<void> {
  userOrThrow(userId);
  return addReport({ type: 'user', userId }, reason, note);
}

export function reportMessage(messageId: string, reason: ReportReason, note?: string): Promise<void> {
  const message = store.messages.find((m) => m.id === messageId);
  if (!message || !isMember(message.conversationId, getCurrentUserId())) throw new Error('Message not found');
  return addReport({ type: 'message', messageId }, reason, note);
}

// ---------------------------------------------------------------------------------------------
// Demo media (Stage 1 only: Stage 2 uploads real photos and recordings)

/** The sample photos the composer offers. */
export function getSamplePhotos(): MessageImage[] {
  return structuredClone([...DEMO_PHOTOS]);
}

/** What a simulated recording sends: a sample clip, labelled with the "recorded" length. */
export function sampleVoiceMessage(index: number, durationSeconds: number): MessageAudio {
  return demoAudio(index, durationSeconds);
}

// ---------------------------------------------------------------------------------------------
// Privacy

export async function getPrivacySettings(): Promise<PrivacySettings> {
  await delay();
  const { whoCanMessage, whoCanCall } = userOrThrow(getCurrentUserId());
  return { whoCanMessage, whoCanCall };
}

export async function updatePrivacySettings(patch: Partial<PrivacySettings>): Promise<PrivacySettings> {
  const me = getCurrentUserId();
  await guardedWrite();
  const user = userOrThrow(me);
  if (patch.whoCanMessage) user.whoCanMessage = patch.whoCanMessage;
  if (patch.whoCanCall) user.whoCanCall = patch.whoCanCall;
  saveStore();
  return { whoCanMessage: user.whoCanMessage, whoCanCall: user.whoCanCall };
}

/** What a profile's Message and Call buttons may do, with the reason when not (product §12.3). */
export async function getContactPermissions(
  userId: string,
): Promise<{ canMessage: Permission; canCall: Permission; hasConversation: boolean }> {
  await delay(0, 0);
  const me = getCurrentUserId();
  const peer = userOrThrow(userId);
  const conversation = conversationWith(me, userId);
  return structuredClone({
    canMessage: messagePermission(me, peer, conversation),
    canCall: callPermission(me, peer, conversation),
    hasConversation: conversation !== undefined,
  });
}
