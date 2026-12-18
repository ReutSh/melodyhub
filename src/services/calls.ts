import { DEMO_CALL_VIDEO } from '../mocks/demoMedia';
import type { Call, CallType, CallWithPeer } from '../types';
import { delay, simulateWrite } from './delay';
import { CALL_TIMING } from './demo/scripts';
import { createEmitter } from './events';
import {
  appendMessage,
  emitConversation,
  emitInboxChanged,
  findConversation,
  isMember,
  MessagingPermissionError,
  newId,
  peerIdOf,
  userOrThrow,
} from './messaging';
import { callPermission } from './permissions';
import { getCurrentUserId } from './session';
import { getStoreGeneration, saveStore, store } from './store';
import type { Unsubscribe } from './messaging';

/**
 * Calls (specs/stage-1.md §14.4, §14.7; specs/product.md §12.2). Stage 1 is a mock: no camera,
 * microphone or network. An outgoing call connects after 3 s; an incoming one comes from the demo
 * tools and is missed after 30 s. Each finished call adds a call entry to the conversation.
 *
 * State changes after the call starts (answer, decline, end) are local and never fail, so a flaky
 * network can't leave someone stuck in a call.
 */

/** In-app calls in Stage 1; meeting links in the Stage 2 interim (product §12.4). */
export function getCallCapabilities(): { inAppCalls: boolean; meetingLinks: boolean } {
  return { inAppCalls: true, meetingLinks: false };
}

/** Stage 1: the other person's "camera" in a video call is a looping sample clip. */
export function getDemoCallVideoUrl(): string {
  return DEMO_CALL_VIDEO;
}

const callEvents = createEmitter<Call>();
const incomingEvents = createEmitter<CallWithPeer>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Runs a local change as a promise: a thrown error (e.g. an unknown call) becomes a rejection. */
function local<T>(change: () => T): Promise<T> {
  return new Promise((resolve) => {
    resolve(change());
  });
}

const FINAL = new Set<Call['status']>(['ended', 'missed', 'declined', 'cancelled', 'failed']);

function findCall(id: string): Call {
  const call = store.calls.find((c) => c.id === id);
  if (!call) throw new Error('Call not found');
  return call;
}

function clearTimer(id: string): void {
  const timer = timers.get(id);
  if (timer !== undefined) clearTimeout(timer);
  timers.delete(id);
}

function publish(call: Call): void {
  const copy = structuredClone(call);
  callEvents.emit(call.id, copy);
  emitConversation(call.conversationId, { type: 'call.updated', call: copy });
}

/** Moves a call to a final state and adds its entry to the conversation. */
function finish(call: Call, status: Extract<Call['status'], 'ended' | 'missed' | 'declined' | 'cancelled' | 'failed'>): Call {
  clearTimer(call.id);
  const endedAt = new Date().toISOString();
  call.status = status;
  call.endedAt = endedAt;
  if (status === 'ended' && call.startedAt) {
    call.durationSeconds = Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(call.startedAt)) / 1000));
  }
  if (findConversation(call.conversationId)) {
    appendMessage({ id: newId('m'), conversationId: call.conversationId, senderId: call.callerId, createdAt: endedAt, kind: 'call', callId: call.id });
  }
  saveStore();
  publish(call);
  return structuredClone(call);
}

function withPeer(call: Call, me: string): CallWithPeer {
  return structuredClone({ ...call, peer: userOrThrow(call.callerId === me ? call.calleeId : call.callerId) });
}

/** The call I'm in or that is ringing for me, if any. */
function activeCallFor(userId: string): Call | undefined {
  return store.calls.find((c) => !FINAL.has(c.status) && (c.callerId === userId || c.calleeId === userId));
}

/** Starts a call. It rings, then the other person (a mock) answers after 3 s. */
export async function startCall(conversationId: string, type: CallType): Promise<CallWithPeer> {
  const me = getCurrentUserId();
  const conversation = findConversation(conversationId);
  const peerId = peerIdOf(conversationId, me);
  if (!conversation || !isMember(conversationId, me) || !peerId) throw new Error('Conversation not found');
  const peer = userOrThrow(peerId);
  const permission = callPermission(me, peer, conversation);
  if (!permission.allowed) throw new MessagingPermissionError(permission.reason);
  if (activeCallFor(me)) throw new Error('You’re already in a call');
  const generation = getStoreGeneration();
  await simulateWrite();
  if (getStoreGeneration() !== generation) throw new Error('The demo data was reset while calling');

  const call: Call = { id: newId('call'), conversationId, callerId: me, calleeId: peerId, type, status: 'ringing', createdAt: new Date().toISOString() };
  store.calls.push(call);
  saveStore();
  timers.set(
    call.id,
    setTimeout(() => {
      timers.delete(call.id);
      if (getStoreGeneration() !== generation || call.status !== 'ringing') return;
      call.status = 'ongoing';
      call.startedAt = new Date().toISOString();
      saveStore();
      publish(call);
    }, CALL_TIMING.connectAfterMs),
  );
  publish(call);
  return withPeer(call, me);
}

export function answerCall(id: string): Promise<Call> {
  return local(() => {
    const call = findCall(id);
    if (call.status !== 'ringing' || call.calleeId !== getCurrentUserId()) return structuredClone(call);
    clearTimer(id);
    call.status = 'ongoing';
    call.startedAt = new Date().toISOString();
    saveStore();
    publish(call);
    return structuredClone(call);
  });
}

export function declineCall(id: string): Promise<Call> {
  return local(() => {
    const call = findCall(id);
    if (call.status !== 'ringing') return structuredClone(call);
    return finish(call, 'declined');
  });
}

/** The caller hangs up before it connects. */
export function cancelCall(id: string): Promise<Call> {
  return local(() => {
    const call = findCall(id);
    if (call.status !== 'ringing') return structuredClone(call);
    return finish(call, 'cancelled');
  });
}

/** Hangs up: ends a connected call, or cancels/declines one that is still ringing. */
export function endCall(id: string): Promise<Call> {
  return local(() => {
    const call = findCall(id);
    if (call.status === 'ongoing') return finish(call, 'ended');
    if (call.status === 'ringing') return finish(call, call.callerId === getCurrentUserId() ? 'cancelled' : 'declined');
    return structuredClone(call);
  });
}

export function subscribeToCall(id: string, onUpdate: (call: Call) => void): Unsubscribe {
  return callEvents.on(id, onUpdate);
}

/** Calls ringing for the current user. */
export function subscribeToIncomingCalls(onCall: (call: CallWithPeer) => void): Unsubscribe {
  const me = getCurrentUserId();
  return incomingEvents.on(me, onCall);
}

type TrackControl = (callId: string, on: boolean) => Promise<void>;

/** Stage 1: no-ops, the panel holds the state. Later: LiveKit track controls. */
export const setMicrophoneEnabled: TrackControl = () => delay(0, 0);
export const setCameraEnabled: TrackControl = () => delay(0, 0);

/**
 * Demo tools only: someone calls the current user. Uses their conversation, or creates an accepted
 * one. Refused like a real call would be (a block, or my call setting). Missed after 30 s.
 */
export function simulateIncomingCall(fromUserId: string, type: CallType): CallWithPeer {
  const me = getCurrentUserId();
  if (fromUserId === me) throw new Error('Choose someone other than yourself');
  const caller = userOrThrow(fromUserId);
  const meUser = userOrThrow(me);
  if (activeCallFor(me)) throw new Error('You’re already in a call');
  let conversation = store.conversations.find((c) => isMember(c.id, me) && isMember(c.id, fromUserId));
  const permission = callPermission(fromUserId, meUser, conversation);
  if (!permission.allowed) throw new MessagingPermissionError(`${caller.name} can’t call: ${permission.reason}`);
  const now = new Date().toISOString();
  if (!conversation) {
    conversation = { id: newId('cv'), kind: 'direct', createdBy: fromUserId, createdAt: now, lastActivityAt: now, requestState: 'accepted' };
    store.conversations.push(conversation);
    store.conversationMembers.push({ conversationId: conversation.id, userId: fromUserId, joinedAt: now, lastReadAt: now }, { conversationId: conversation.id, userId: me, joinedAt: now });
  }
  const call: Call = { id: newId('call'), conversationId: conversation.id, callerId: fromUserId, calleeId: me, type, status: 'ringing', createdAt: now };
  store.calls.push(call);
  saveStore();
  const generation = getStoreGeneration();
  timers.set(
    call.id,
    setTimeout(() => {
      timers.delete(call.id);
      if (getStoreGeneration() === generation && call.status === 'ringing') finish(call, 'missed');
    }, CALL_TIMING.missedAfterMs),
  );
  const incoming = withPeer(call, me);
  incomingEvents.emit(me, incoming);
  publish(call);
  emitInboxChanged();
  return incoming;
}

/**
 * A call can't survive a refresh (product §12.2): calls left ringing or connected in saved data
 * are closed when the app loads.
 */
export function settleOrphanedCalls(): void {
  let changed = false;
  for (const call of store.calls) {
    if (FINAL.has(call.status) || timers.has(call.id)) continue;
    changed = true;
    call.status = call.status === 'ongoing' ? 'ended' : 'missed';
    call.endedAt = new Date().toISOString();
    if (call.status === 'ended' && call.startedAt) {
      call.durationSeconds = Math.max(1, Math.round((Date.parse(call.endedAt) - Date.parse(call.startedAt)) / 1000));
    }
    if (findConversation(call.conversationId) && !store.messages.some((m) => m.kind === 'call' && m.callId === call.id)) {
      store.messages.push({ id: newId('m'), conversationId: call.conversationId, senderId: call.callerId, createdAt: call.endedAt, kind: 'call', callId: call.id });
    }
  }
  if (changed) saveStore();
}

// Runs once when the app loads.
settleOrphanedCalls();
